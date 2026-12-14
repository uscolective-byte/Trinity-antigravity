import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { sign, VERSION } from './protocol.mjs';
import { createSignedActionExecutor, openLocalUrlHandler } from './local-agent.mjs';

test('signed open_file action executes once, rejects replay/tampering, and writes audit entries', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'trinity-agent-file-'));
  try {
    await fs.mkdir(path.join(root, 'notes'), { recursive: true });
    const todoFile = path.join(root, 'notes', 'todo.md');
    await fs.writeFile(todoFile, '# Todo\n- Build Trinity\n', 'utf8');

    const key = 'local-agent-signing-key-0123456789abcdef';
    const opened = [];
    const audit = [];

    const execute = createSignedActionExecutor({
      bridgeKeys: [key],
      deviceId: 'pc-1',
      allowedRoots: [root],
      fileOpener: async (resolved) => {
        opened.push(resolved);
        return { ok: true };
      },
      auditLogger: (entry) => audit.push(entry)
    });

    const now = Date.now();
    const envelope = {
      version: VERSION,
      action: 'open_file',
      deviceId: 'pc-1',
      relativePath: 'notes/todo.md',
      mode: 'reveal_or_open',
      nonce: 'a'.repeat(32),
      timestamp: now
    };
    const signature = await sign(key, envelope);

    const okRes = await execute({ envelope, signature, now });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.ok, true);
    assert.equal(okRes.body.action, 'open_file');
    assert.equal(okRes.body.verifiedExecution, true);
    assert.equal(okRes.body.executionAvailable, true);
    assert.match(okRes.body.receiptId, /^open-file:/);
    assert.equal(opened.length, 1);

    // Replay with same nonce must fail with 401
    const replayRes = await execute({ envelope, signature, now });
    assert.equal(replayRes.status, 401);
    assert.equal(replayRes.body.ok, false);
    assert.equal(replayRes.body.error, 'AUTHENTICATION_FAILED');
    assert.equal(replayRes.body.verifiedExecution, false);

    // Tampered path must fail with 401
    const tampered = await execute({
      envelope: { ...envelope, relativePath: '../secret.txt', nonce: 'b'.repeat(32) },
      signature,
      now
    });
    assert.equal(tampered.status, 401);
    assert.equal(tampered.body.verifiedExecution, false);
    assert.equal(opened.length, 1, 'opener must not run on replay or tampering');
    assert.ok(audit.length >= 3);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('signed open_url action opens public https URL and blocks localhost/private/http URLs', async () => {
  const key = 'local-agent-url-key-fedcba9876543210abcd';
  const openedUrls = [];
  const execute = createSignedActionExecutor({
    bridgeKeys: [key],
    deviceId: 'pc-1',
    allowedRoots: [],
    urlOpener: async (targetUrl) => {
      openedUrls.push(targetUrl);
      return { ok: true };
    }
  });

  const now = Date.now();
  const validEnv = {
    version: VERSION,
    action: 'open_url',
    deviceId: 'pc-1',
    url: 'https://auru.space',
    nonce: 'c'.repeat(32),
    timestamp: now
  };
  const validSig = await sign(key, validEnv);
  const validRes = await execute({ envelope: validEnv, signature: validSig, now });
  assert.equal(validRes.status, 200);
  assert.equal(validRes.body.ok, true);
  assert.equal(validRes.body.verifiedExecution, true);
  assert.equal(validRes.body.url, 'https://auru.space/');
  assert.equal(openedUrls.length, 1);

  // Blocked internal URL fails closed even with valid signature
  const localhostEnv = {
    version: VERSION,
    action: 'open_url',
    deviceId: 'pc-1',
    url: 'https://localhost:7788/admin',
    nonce: 'd'.repeat(32),
    timestamp: now
  };
  const localhostSig = await sign(key, localhostEnv);
  const localhostRes = await execute({ envelope: localhostEnv, signature: localhostSig, now });
  assert.equal(localhostRes.status, 403);
  assert.equal(localhostRes.body.ok, false);
  assert.equal(localhostRes.body.error, 'URL_NOT_ALLOWED');
  assert.equal(localhostRes.body.verifiedExecution, false);
  assert.equal(openedUrls.length, 1);

  // Direct handler rejects http and private IPs
  const httpBlocked = await openLocalUrlHandler({ url: 'http://example.com', opener: async () => ({ ok: true }) });
  assert.equal(httpBlocked.ok, false);
  assert.equal(httpBlocked.error, 'URL_NOT_ALLOWED');
  assert.equal(httpBlocked.verifiedExecution, false);
});
