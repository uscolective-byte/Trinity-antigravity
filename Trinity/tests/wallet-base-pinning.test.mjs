import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  CRYPTO_CHAINS,
  getWalletTerminalOverview,
  saveWalletTerminalConfig,
  createPaymentTerminalCharge,
  verifyTerminalCharge
} from '../src/wallet-terminals.js';

const OWNER_BASE_WALLET = '0xeD9777Ea27f04BBC66b788F540214475EF877135';
const LEGACY_POLYGON_WALLET = '0x0000000000000000000000000000000000001234';
const OTHER_OWNER_WALLET = '0x0000000000000000000000000000000000005678';

/**
 * Creates a real in-memory SQLite D1 adapter with transactional batch() semantics
 * (BEGIN / COMMIT / ROLLBACK) so atomic pinning and rollback behavior are verified
 * against actual SQL execution rather than mock maps.
 */
function createSqliteD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS ops_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT,
      details TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  const DB = {
    prepare(sql) {
      let bound = [];
      return {
        bind(...params) {
          bound = params;
          return this;
        },
        async first() {
          return sqlite.prepare(sql).get(...bound) ?? null;
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...bound) };
        },
        async run() {
          const info = sqlite.prepare(sql).run(...bound);
          return { success: true, meta: { changes: info.changes } };
        }
      };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = [];
        for (const stmt of statements) {
          results.push(await stmt.run());
        }
        sqlite.exec('COMMIT');
        return results;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    }
  };

  return { sqlite, DB };
}

/**
 * Installs a deterministic stub for globalThis.fetch covering ECB FX rates and EVM JSON-RPC.
 * Never performs live network requests or sends real payments.
 */
function withMockedNetwork(handlers, fn) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => {
    const urlStr = String(url);
    if (urlStr.includes('frankfurter.app')) {
      return Response.json({ rates: { USD: 1.0 }, date: '2026-12-14' });
    }
    const payload = JSON.parse(opts.body || '{}');
    if (payload.method === 'eth_blockNumber') {
      return Response.json({ jsonrpc: '2.0', id: payload.id ?? 1, result: handlers.blockHex || '0x100' });
    }
    if (payload.method === 'eth_call') {
      return Response.json({ jsonrpc: '2.0', id: payload.id ?? 1, result: '0x0' });
    }
    if (payload.method === 'eth_getLogs') {
      const filter = payload.params?.[0] || {};
      const logs = handlers.onGetLogs ? handlers.onGetLogs(urlStr, filter) : [];
      return Response.json({ jsonrpc: '2.0', id: payload.id ?? 1, result: logs });
    }
    throw new Error(`Unexpected mocked RPC call: ${payload.method} (${urlStr})`);
  };
  return Promise.resolve().then(fn).finally(() => {
    globalThis.fetch = originalFetch;
  });
}

test('Base wallet pinning: failed D1 batch rolls back charge insert atomically with zero orphan rows', async () => {
  const { sqlite, DB } = createSqliteD1();
  const env = { DB };

  await withMockedNetwork({}, async () => {
    await saveWalletTerminalConfig(env, 'basterix', { crypto_address: OWNER_BASE_WALLET, crypto_network: 'base' });

    // Force the second statement in the D1 batch (ops_terminal_charge_recipients) to fail.
    sqlite.exec(`
      CREATE TRIGGER fail_recipient_insert
      BEFORE INSERT ON ops_terminal_charge_recipients
      BEGIN
        SELECT RAISE(ABORT, 'SIMULATED_BATCH_RECIPIENT_FAILURE');
      END;
    `);

    await assert.rejects(
      createPaymentTerminalCharge(env, 'basterix', {
        amount_eur: 25,
        purpose: 'Atomic rollback test',
        terminal_type: 'crypto'
      }),
      /SIMULATED_BATCH_RECIPIENT_FAILURE/
    );

    const chargeCount = sqlite.prepare('SELECT COUNT(*) AS n FROM ops_terminal_charges_v2').get().n;
    const recipientCount = sqlite.prepare('SELECT COUNT(*) AS n FROM ops_terminal_charge_recipients').get().n;
    assert.equal(chargeCount, 0, 'failed batch must roll back ops_terminal_charges_v2 insert');
    assert.equal(recipientCount, 0, 'failed batch must leave zero rows in ops_terminal_charge_recipients');
  });
});

test('Base wallet pinning: legacy unpinned charges enforce strict owner isolation', async () => {
  const { sqlite, DB } = createSqliteD1();
  const env = {
    DB,
    TRINITY_OWNER_EVM_WALLET: OWNER_BASE_WALLET,
    TRINITY_OWNER_EVM_NETWORK: 'base'
  };
  const observedLogs = [];

  await withMockedNetwork({
    onGetLogs(url, filter) {
      observedLogs.push({ url, contract: filter.address, recipientTopic: filter.topics[2] });
      return [];
    }
  }, async () => {
    await getWalletTerminalOverview(env, 'owner-alpha');

    // Configure separate D1 profiles for owner-alpha and owner-beta; leave owner-gamma without crypto_address.
    sqlite.prepare(
      "INSERT INTO ops_wallet_terminals(owner_id, crypto_address, crypto_network) VALUES(?, ?, 'polygon')"
    ).run('owner-alpha', LEGACY_POLYGON_WALLET);
    sqlite.prepare(
      "INSERT INTO ops_wallet_terminals(owner_id, crypto_address, crypto_network) VALUES(?, ?, 'base')"
    ).run('owner-beta', OTHER_OWNER_WALLET);

    // Seed unpinned legacy Polygon charges (no ops_terminal_charge_recipients row for owner-alpha or owner-gamma).
    const legacyChargeId = 'CHG-LEGACY01';
    sqlite.prepare(`
      INSERT INTO ops_terminal_charges_v2(
        id, owner_id, amount_cents, currency, purpose, variable_symbol, terminal_type,
        status, crypto_chain, crypto_units, crypto_start_block, fx_rate, fx_date
      ) VALUES(?, ?, 1500, 'EUR', 'Legacy Polygon invoice', '10000001', 'crypto', 'pending', 'polygon', '15000000', 100, 1.0, '2026-12-14')
    `).run(legacyChargeId, 'owner-alpha');

    // Insert a recipient row with the same charge_id under a different owner to verify composite (owner_id, charge_id) isolation.
    sqlite.prepare(
      'INSERT INTO ops_terminal_charge_recipients(owner_id, charge_id, address) VALUES(?, ?, ?)'
    ).run('owner-beta', legacyChargeId, OTHER_OWNER_WALLET);

    const gammaChargeId = 'CHG-LEGACY02';
    sqlite.prepare(`
      INSERT INTO ops_terminal_charges_v2(
        id, owner_id, amount_cents, currency, purpose, variable_symbol, terminal_type,
        status, crypto_chain, crypto_units, crypto_start_block, fx_rate, fx_date
      ) VALUES(?, ?, 2000, 'EUR', 'Unconfigured guest legacy invoice', '10000002', 'crypto', 'pending', 'polygon', '20000000', 100, 1.0, '2026-12-14')
    `).run(gammaChargeId, 'owner-gamma');

    // 1. owner-alpha falls back to owner-alpha's own legacy Polygon profile (not owner-beta and not TRINITY_OWNER_EVM_WALLET).
    const alphaRes = await verifyTerminalCharge(env, 'owner-alpha', { charge_id: legacyChargeId });
    assert.equal(alphaRes.verified, false);
    assert.equal(alphaRes.checked, true);
    assert.equal(observedLogs.length, 1);
    assert.equal(observedLogs[0].url, CRYPTO_CHAINS.polygon.rpc);
    assert.equal(observedLogs[0].contract, CRYPTO_CHAINS.polygon.usdc);
    assert.ok(
      observedLogs[0].recipientTopic.endsWith('0000000000000000000000000000000000001234'),
      `expected owner-alpha Polygon recipient topic, got ${observedLogs[0].recipientTopic}`
    );

    // 2. owner-beta cannot verify owner-alpha's charge (404 isolation).
    await assert.rejects(
      verifyTerminalCharge(env, 'owner-beta', { charge_id: legacyChargeId }),
      (err) => err.status === 404
    );

    // 3. Non-owner owner-gamma with no crypto_address must NOT inherit another owner's wallet or TRINITY_OWNER_EVM_WALLET.
    const gammaRes = await verifyTerminalCharge(env, 'owner-gamma', { charge_id: gammaChargeId });
    assert.equal(gammaRes.verified, false);
    assert.equal(gammaRes.checked, false);
    assert.equal(observedLogs.length, 1, 'must not query RPC when non-owner has no configured address');
  });
});

test('Base wallet pinning: pending charge remains unpaid when no matching Transfer event exists', async () => {
  const { sqlite, DB } = createSqliteD1();
  const env = { DB };

  let rpcMode = 'empty';
  await withMockedNetwork({
    onGetLogs(_url, filter) {
      if (rpcMode === 'underpaid') {
        return [{
          transactionHash: '0x' + 'aa'.repeat(32),
          logIndex: '0x0',
          blockNumber: '0x100',
          // 9.99 USDC (9_990_000 units) is less than required 10.00 USDC (10_000_000 units).
          data: '0x' + (9_990_000n).toString(16).padStart(64, '0'),
          topics: filter.topics
        }];
      }
      return [];
    }
  }, async () => {
    await saveWalletTerminalConfig(env, 'admin', { crypto_address: OWNER_BASE_WALLET, crypto_network: 'base' });
    const created = await createPaymentTerminalCharge(env, 'admin', {
      amount_eur: 10,
      purpose: 'Pending Base payment check',
      terminal_type: 'crypto'
    });
    assert.equal(created.paid, false);
    assert.equal(created.status, 'pending');
    assert.equal(created.channels.crypto.network, 'base');
    assert.equal(created.channels.crypto.chain_id, 8453);
    assert.equal(created.channels.crypto.address, OWNER_BASE_WALLET);

    // No Transfer logs -> stays pending with zero ledger entries.
    const checkEmpty = await verifyTerminalCharge(env, 'admin', { charge_id: created.charge_id });
    assert.equal(checkEmpty.verified, false);
    assert.equal(checkEmpty.checked, true);
    assert.equal(checkEmpty.charge.status, 'pending');

    // Underpaid Transfer log -> still stays pending with zero ledger entries.
    rpcMode = 'underpaid';
    const checkUnderpaid = await verifyTerminalCharge(env, 'admin', { charge_id: created.charge_id });
    assert.equal(checkUnderpaid.verified, false);
    assert.equal(checkUnderpaid.checked, true);
    assert.equal(checkUnderpaid.charge.status, 'pending');

    const dbCharge = sqlite.prepare('SELECT status, evidence_ref FROM ops_terminal_charges_v2 WHERE id=?').get(created.charge_id);
    assert.equal(dbCharge.status, 'pending');
    assert.equal(dbCharge.evidence_ref, null);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM ops_wallet_ledger').get().n, 0);
  });
});

test('Base wallet pinning: new Base USDC charges pin owner wallet while open legacy Polygon charges stay pinned to Polygon recipient', async () => {
  const { sqlite, DB } = createSqliteD1();
  const env = { DB };
  const observedLogs = [];

  await withMockedNetwork({
    onGetLogs(url, filter) {
      observedLogs.push({ url, contract: filter.address, recipientTopic: filter.topics[2] });
      return [];
    }
  }, async () => {
    // 1. Start with owner profile on legacy Polygon recipient and create an open Polygon charge.
    await saveWalletTerminalConfig(env, 'basterix', {
      crypto_address: LEGACY_POLYGON_WALLET,
      crypto_network: 'polygon'
    });
    const polygonCharge = await createPaymentTerminalCharge(env, 'basterix', {
      amount_eur: 12,
      purpose: 'Open Polygon charge before Base cutover',
      terminal_type: 'crypto'
    });
    assert.equal(polygonCharge.channels.crypto.network, 'polygon');
    assert.equal(polygonCharge.channels.crypto.chain_id, 137);
    assert.equal(polygonCharge.channels.crypto.address, LEGACY_POLYGON_WALLET);

    // 2. Also simulate an already-open pre-cutover legacy Polygon charge pinned atomically before switching to Base.
    const pinnedLegacyId = 'CHG-PRECUT01';
    sqlite.prepare(`
      INSERT INTO ops_terminal_charges_v2(
        id, owner_id, amount_cents, currency, purpose, variable_symbol, terminal_type,
        status, crypto_chain, crypto_units, crypto_start_block, fx_rate, fx_date
      ) VALUES(?, 'basterix', 1800, 'EUR', 'Pre-cutover legacy Polygon charge', '20000001', 'crypto', 'pending', 'polygon', '18000000', 100, 1.0, '2026-12-14')
    `).run(pinnedLegacyId);
    sqlite.prepare(
      'INSERT INTO ops_terminal_charge_recipients(owner_id, charge_id, address) VALUES(?, ?, ?)'
    ).run('basterix', pinnedLegacyId, LEGACY_POLYGON_WALLET);

    // 3. Switch owner profile to Base Mainnet and the new owner EVM wallet.
    await saveWalletTerminalConfig(env, 'basterix', {
      crypto_address: OWNER_BASE_WALLET,
      crypto_network: 'base'
    });
    const baseCharge = await createPaymentTerminalCharge(env, 'basterix', {
      amount_eur: 30,
      purpose: 'New Base Mainnet USDC charge',
      terminal_type: 'crypto'
    });
    assert.equal(baseCharge.paid, false);
    assert.equal(baseCharge.channels.crypto.network, 'base');
    assert.equal(baseCharge.channels.crypto.chain_id, 8453);
    assert.equal(baseCharge.channels.crypto.address, OWNER_BASE_WALLET);
    assert.equal(baseCharge.channels.crypto.token_contract, CRYPTO_CHAINS.base.usdc);

    // Confirm all three charges have immutable per-charge recipient rows.
    const savedRecipients = sqlite.prepare(
      'SELECT charge_id, address FROM ops_terminal_charge_recipients WHERE owner_id=? ORDER BY charge_id'
    ).all('basterix');
    assert.equal(savedRecipients.length, 3);
    const byId = Object.fromEntries(savedRecipients.map((r) => [r.charge_id, r.address]));
    assert.equal(byId[polygonCharge.charge_id], LEGACY_POLYGON_WALLET);
    assert.equal(byId[pinnedLegacyId], LEGACY_POLYGON_WALLET);
    assert.equal(byId[baseCharge.charge_id], OWNER_BASE_WALLET);

    // 4. Verify all three charges: Polygon charges check Polygon RPC + old recipient; Base charge checks Base RPC + new owner wallet.
    for (const id of [polygonCharge.charge_id, pinnedLegacyId, baseCharge.charge_id]) {
      const res = await verifyTerminalCharge(env, 'basterix', { charge_id: id });
      assert.equal(res.verified, false);
      assert.equal(res.checked, true);
      assert.equal(res.charge.status, 'pending');
    }

    assert.equal(observedLogs.length, 3);
    // Open Polygon charge #1
    assert.equal(observedLogs[0].url, CRYPTO_CHAINS.polygon.rpc);
    assert.equal(observedLogs[0].contract, CRYPTO_CHAINS.polygon.usdc);
    assert.ok(observedLogs[0].recipientTopic.endsWith('0000000000000000000000000000000000001234'));
    // Pinned pre-cutover legacy Polygon charge #2
    assert.equal(observedLogs[1].url, CRYPTO_CHAINS.polygon.rpc);
    assert.equal(observedLogs[1].contract, CRYPTO_CHAINS.polygon.usdc);
    assert.ok(observedLogs[1].recipientTopic.endsWith('0000000000000000000000000000000000001234'));
    // New Base Mainnet USDC charge #3
    assert.equal(observedLogs[2].url, CRYPTO_CHAINS.base.rpc);
    assert.equal(observedLogs[2].contract, CRYPTO_CHAINS.base.usdc);
    assert.ok(observedLogs[2].recipientTopic.endsWith(OWNER_BASE_WALLET.slice(2).toLowerCase()));
  });
});

test('Base wallet pinning: TRINITY_OWNER_EVM_WALLET env fallback creates and pins Base USDC charge immutably', async () => {
  const { sqlite, DB } = createSqliteD1();
  const env = {
    DB,
    TRINITY_OWNER_EVM_WALLET: OWNER_BASE_WALLET,
    TRINITY_OWNER_EVM_NETWORK: 'base'
  };
  const observedLogs = [];

  await withMockedNetwork({
    onGetLogs(url, filter) {
      observedLogs.push({ url, contract: filter.address, recipientTopic: filter.topics[2] });
      return [];
    }
  }, async () => {
    // Owner 'admin' has no D1 row yet -> uses env TRINITY_OWNER_EVM_WALLET on Base and pins it atomically.
    const envCharge = await createPaymentTerminalCharge(env, 'admin', {
      amount_eur: 15,
      purpose: 'Env-wired Base owner charge',
      terminal_type: 'crypto'
    });
    assert.equal(envCharge.channels.crypto.network, 'base');
    assert.equal(envCharge.channels.crypto.chain_id, 8453);
    assert.equal(envCharge.channels.crypto.address, OWNER_BASE_WALLET);

    // Later changing D1 profile to a different wallet/network must NOT retarget the already-pinned charge.
    await saveWalletTerminalConfig(env, 'admin', {
      crypto_address: OTHER_OWNER_WALLET,
      crypto_network: 'arbitrum'
    });

    const verifyRes = await verifyTerminalCharge(env, 'admin', { charge_id: envCharge.charge_id });
    assert.equal(verifyRes.verified, false);
    assert.equal(verifyRes.checked, true);
    assert.equal(observedLogs.length, 1);
    assert.equal(observedLogs[0].url, CRYPTO_CHAINS.base.rpc);
    assert.equal(observedLogs[0].contract, CRYPTO_CHAINS.base.usdc);
    assert.ok(observedLogs[0].recipientTopic.endsWith(OWNER_BASE_WALLET.slice(2).toLowerCase()));

    const row = sqlite.prepare(
      'SELECT address FROM ops_terminal_charge_recipients WHERE owner_id=? AND charge_id=?'
    ).get('admin', envCharge.charge_id);
    assert.equal(row.address, OWNER_BASE_WALLET);
  });
});
