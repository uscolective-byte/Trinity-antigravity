import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getTetrakisStatus,
  encodeTtkTransfer,
  parseTtkAmount,
  TTK_OWNER_WALLET,
  TTK_TREASURY_WALLET,
  TTK_RUNTIME_KECCAK256,
  TTK_TOKEN,
  TTK_UTILITY_PILLARS
} from '../src/crypto-value-engine.js';

const artifact = JSON.parse(readFileSync(new URL('../../contracts/tetrakis/build/TetrakisToken.json', import.meta.url), 'utf8'));
const contractAddress = '0x4d308452a96d7dabfd2f33d92677a3a2724f387e';
const recipient = '0xeD9777Ea27f04BBC66b788F540214475EF877135';

test('TTK amount parser uses exact 18-decimal integer units', () => {
  assert.equal(TTK_TOKEN.totalSupply, 1_000_000_000n);
  assert.equal(parseTtkAmount('1'), 10n ** 18n);
  assert.equal(parseTtkAmount('1.000000000000000001'), 10n ** 18n + 1n);
  assert.equal(parseTtkAmount('1000000000'), 1_000_000_000n * 10n ** 18n);
});

test('TTK amount parser rejects zero, malformed precision and values above supply', () => {
  assert.throws(() => parseTtkAmount('0'), /greater than zero|allowed range/);
  assert.throws(() => parseTtkAmount('1.0000000000000000001'), /18 decimal places/);
  assert.throws(() => parseTtkAmount('1000000001'), /total supply/);
  assert.throws(() => parseTtkAmount('-1'), /18 decimal places/);
});

test('ERC-20 transfer calldata encodes the exact recipient and amount', () => {
  const units = parseTtkAmount('25.5');
  const data = encodeTtkTransfer(recipient, units);
  assert.equal(data.slice(0, 10), '0xa9059cbb');
  assert.equal(data.length, 138);
  assert.ok(data.toLowerCase().includes(recipient.slice(2).toLowerCase()));
  assert.equal(BigInt(`0x${data.slice(-64)}`), units);
  assert.throws(() => encodeTtkTransfer('0x0000000000000000000000000000000000000000', units), /valid non-zero EVM address/);
});

test('TTK token metadata and status expose 4 native ecosystem utility pillars with zero TON branding', async () => {
  assert.equal(TTK_TOKEN.logo, '/tetrakis-logo.png');
  assert.equal(TTK_UTILITY_PILLARS.length, 4);
  assert.deepEqual(
    TTK_UTILITY_PILLARS.map((pillar) => pillar.id),
    ['in_chat_payments', 'mini_apps_ai_studio', 'domains_handles_assets', 'creator_compute_space']
  );

  const status = await getTetrakisStatus({}, { fetchImpl: async () => { throw new Error('must not call RPC'); } });
  assert.equal(status.logo, '/tetrakis-logo.png');
  assert.equal(status.utility_pillars.length, 4);
  assert.deepEqual(status.utility_pillars, TTK_UTILITY_PILLARS);
  assert.doesNotMatch(JSON.stringify(status), /\bton\b|ton-style|ton space|tonkeeper|toncoin/i);
});

test('TTK payment stays disabled when deployment configuration is missing', async () => {
  let calls = 0;
  const status = await getTetrakisStatus({}, { fetchImpl: async () => { calls++; throw new Error('must not call RPC'); } });
  assert.equal(status.deployment_status, 'not_configured');
  assert.equal(status.market_price, null);
  assert.equal(status.market_price_status, 'unavailable');
  assert.equal(status.payments.enabled, false);
  assert.equal(calls, 0);
});

test('TTK deployment verification checks chain ID and exact committed runtime hash', async () => {
  assert.equal(artifact.runtimeKeccak256, TTK_RUNTIME_KECCAK256);
  const fetchImpl = async (_url, options) => {
    const request = JSON.parse(options.body);
    const result = request.method === 'eth_chainId' ? '0x2105' : artifact.deployedBytecode;
    return { ok: true, json: async () => ({ jsonrpc: '2.0', id: request.id, result }) };
  };
  const status = await getTetrakisStatus({
    TTK_CHAIN_ID: '8453',
    TTK_CONTRACT_ADDRESS: contractAddress,
    TTK_PAYMENT_RECIPIENT: recipient
  }, { fetchImpl });
  assert.equal(status.deployment_status, 'deployed_verified');
  assert.equal(status.contract_address.toLowerCase(), contractAddress);
  assert.equal(status.payments.enabled, true);
  assert.equal(status.payments.recipient, recipient);
  assert.equal(status.allocations.founder_wallet, TTK_OWNER_WALLET);
  assert.equal(status.allocations.treasury_wallet, TTK_TREASURY_WALLET);
});

test('TTK owner wallet env var exposes public address without enabling unverified payments', async () => {
  assert.equal(TTK_OWNER_WALLET, '0xeD9777Ea27f04BBC66b788F540214475EF877135');
  assert.equal(TTK_TOKEN.founderWallet, '0xeD9777Ea27f04BBC66b788F540214475EF877135');

  const status = await getTetrakisStatus({
    TRINITY_OWNER_EVM_WALLET: '0xeD9777Ea27f04BBC66b788F540214475EF877135',
    TTK_PAYMENT_RECIPIENT: '0xeD9777Ea27f04BBC66b788F540214475EF877135'
  }, { fetchImpl: async () => { throw new Error('must not call RPC without contract address'); } });

  assert.equal(status.deployment_status, 'not_configured');
  assert.equal(status.payments.enabled, false);
  assert.equal(status.owner_wallet.configured, true);
  assert.equal(status.owner_wallet.address, '0xeD9777Ea27f04BBC66b788F540214475EF877135');
  assert.equal(status.owner_wallet.source, 'env:TRINITY_OWNER_EVM_WALLET');
  assert.equal(status.owner_wallet.ownership_verified, false);

  const invalidOwner = await getTetrakisStatus({
    TRINITY_OWNER_EVM_WALLET: '0x0000000000000000000000000000000000000000'
  }, { fetchImpl: async () => { throw new Error('must fail closed before RPC'); } });
  assert.equal(invalidOwner.deployment_status, 'invalid_configuration');
  assert.equal(invalidOwner.payments.enabled, false);
});

test('TTK payment stays disabled when bytecode or RPC network differs', async () => {
  const env = { TTK_CHAIN_ID: '8453', TTK_CONTRACT_ADDRESS: contractAddress, TTK_PAYMENT_RECIPIENT: recipient };
  const wrongCode = async (_url, options) => {
    const request = JSON.parse(options.body);
    const result = request.method === 'eth_chainId' ? '0x2105' : '0x6000';
    return { ok: true, json: async () => ({ result }) };
  };
  const wrongNetwork = async (_url, options) => {
    const request = JSON.parse(options.body);
    const result = request.method === 'eth_chainId' ? '0x14a34' : artifact.deployedBytecode;
    return { ok: true, json: async () => ({ result }) };
  };
  assert.equal((await getTetrakisStatus(env, { fetchImpl: wrongCode })).deployment_status, 'contract_mismatch');
  assert.equal((await getTetrakisStatus(env, { fetchImpl: wrongNetwork })).deployment_status, 'network_mismatch');
  assert.equal((await getTetrakisStatus({ ...env, TTK_PAYMENT_RECIPIENT: 'invalid' })).payments.enabled, false);
});

test('Proof-of-Execution re-exports: create receipt, build Merkle tree and verify proof', async () => {
  const { createExecutionReceipt, hashExecutionReceipt, MerkleExecutionTree, verifyExecutionProof } = await import('../src/crypto-value-engine.js');
  const r1 = createExecutionReceipt({ taskId: 'ttk-task-1', agentId: 'jericho123', gasUnits: 25, exitCode: 0 });
  const r2 = createExecutionReceipt({ taskId: 'ttk-task-2', agentId: 'aura_codegen', gasUnits: 75, exitCode: 0 });

  assert.equal(r1.receiptHash, hashExecutionReceipt(r1));

  const tree = new MerkleExecutionTree([r1, r2]);
  const root = tree.getRoot();
  const proof1 = tree.getProof(1);

  assert.ok(verifyExecutionProof(r2.receiptHash, proof1, root));
  assert.equal(verifyExecutionProof(r1.receiptHash, proof1, root), false);
});
