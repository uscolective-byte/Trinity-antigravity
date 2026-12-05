import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { directChatTool, fastChatInstructions } from '../src/fast-chat.js';
import { toolReceiptForOutcome, unresolvedToolOutcome } from '../src/engine.js';
import { ANTI_SIMULATION_DIRECTIVE, COMMUNICATION_STYLE, buildConversationalPrompt } from '../src/cognition.js';
import { skillRegistry } from '../src/skillRegistry.js';
import { openLocalFileHandler } from '../../PC-Bridge-V3/open-local-file.mjs';

test('Category 1 (Positive): deterministic routing and verified execution for local files and web pages', async () => {
  const fullTools = ['pc_open_file', 'pc_file_read', 'pc_open_url', 'web_fetch'];

  assert.deepEqual(directChatTool('otvor súbor docs/notes.md', fullTools), {
    name: 'pc_open_file',
    arguments: { path: 'docs/notes.md' }
  });
  assert.deepEqual(directChatTool('prečítaj súbor report.txt', fullTools), {
    name: 'pc_file_read',
    arguments: { path: 'report.txt' }
  });
  assert.deepEqual(directChatTool('otvor stránku https://auru.space', fullTools), {
    name: 'pc_open_url',
    arguments: { url: 'https://auru.space/' }
  });
  assert.deepEqual(directChatTool('choď na https://example.com/docs', fullTools), {
    name: 'pc_open_url',
    arguments: { url: 'https://example.com/docs' }
  });
  assert.deepEqual(directChatTool('prečítaj stránku https://auru.space', fullTools), {
    name: 'web_fetch',
    arguments: { url: 'https://auru.space/' }
  });

  // End-to-end bounded openLocalFile skill connected to real PC-Bridge-V3 openLocalFileHandler
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'trinity-e2e-open-'));
  try {
    await fs.writeFile(path.join(workspace, 'brief.txt'), 'Verified Trinity file content', 'utf8');
    const opened = [];
    const fileRes = await skillRegistry.execute(
      'openLocalFile',
      { relativePath: 'brief.txt', deviceId: 'pc-1' },
      {},
      {
        executor: ({ relativePath, deviceId }) => openLocalFileHandler({
          relativePath,
          deviceId,
          allowedRoots: [workspace],
          opener: async (resolved) => {
            opened.push(resolved);
            return { ok: true };
          }
        })
      }
    );
    assert.equal(fileRes.ok, true);
    assert.equal(fileRes.action, 'open_file');
    assert.equal(fileRes.verifiedExecution, true);
    assert.equal(fileRes.executionAvailable, true);
    assert.match(fileRes.receiptId, /^open-file:/);
    assert.equal(opened.length, 1);
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }

  // Verified web page fetch returns exact status, title, and receiptId
  const webRes = await skillRegistry.execute(
    'openWebPage',
    { url: 'https://auru.space', mode: 'fetch' },
    {},
    {
      fetchImpl: async () => new Response('<html><head><title>Trinity Portal</title></head><body><h1>Hello Ivan</h1></body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' }
      })
    }
  );
  assert.equal(webRes.ok, true);
  assert.equal(webRes.verifiedExecution, true);
  assert.equal(webRes.status, 200);
  assert.equal(webRes.title, 'Trinity Portal');
  assert.match(webRes.excerpt, /Hello Ivan/);
  assert.match(webRes.receiptId, /^web-fetch:/);

  // Strict receipt verifier accepts pc_open_file and pc_open_url ONLY with verified evidence
  const validFileReceipt = toolReceiptForOutcome('pc_open_file', {
    action: 'open_file',
    success: true,
    _evidence: { effect: 'mutation', receipt_id: 'rcpt-file-1' }
  });
  assert.equal(validFileReceipt.status, 'completed');

  const validUrlReceipt = toolReceiptForOutcome('pc_open_url', {
    action: 'open_url',
    success: true,
    _evidence: { effect: 'mutation', receipt_id: 'rcpt-url-1' }
  });
  assert.equal(validUrlReceipt.status, 'completed');
});

test('Category 2 (Negative / Error): traversal, executables, blocked URLs, and unverified receipts fail closed', async () => {
  const fullTools = ['pc_open_file', 'pc_file_read', 'pc_open_url', 'web_fetch'];

  // directChatTool must not route traversal or executable extensions
  assert.equal(directChatTool('otvor súbor ../secret.txt', fullTools), null);
  assert.equal(directChatTool('otvor súbor payload.exe', fullTools), null);
  assert.equal(directChatTool('otvor súbor install.ps1', fullTools), null);

  // openLocalFile rejects traversal, absolute paths, and executable files
  for (const badPath of ['../secret.txt', '/etc/passwd', 'C:\\Windows\\win.ini']) {
    const res = await skillRegistry.execute('openLocalFile', { relativePath: badPath }, {});
    assert.equal(res.ok, false);
    assert.equal(res.error, 'PATH_NOT_ALLOWED_OR_MISSING');
    assert.equal(res.verifiedExecution, false);
  }
  for (const badExt of ['virus.exe', 'script.ps1', 'run.bat', 'hack.sh']) {
    const res = await skillRegistry.execute('openLocalFile', { relativePath: badExt }, {});
    assert.equal(res.ok, false);
    assert.equal(res.error, 'EXTENSION_NOT_ALLOWED');
    assert.equal(res.verifiedExecution, false);
  }

  // openWebPage blocks non-https, localhost, private IPs, credentials, and reports HTTP errors honestly
  for (const badUrl of [
    'http://example.com',
    'https://localhost:7788/status',
    'https://127.0.0.1/secret',
    'https://192.168.1.1/router',
    'https://user:pass@example.com'
  ]) {
    const res = await skillRegistry.execute('openWebPage', { url: badUrl }, {});
    assert.equal(res.ok, false);
    assert.equal(res.error, 'URL_NOT_ALLOWED');
    assert.equal(res.verifiedExecution, false);
  }

  const http404 = await skillRegistry.execute(
    'openWebPage',
    { url: 'https://example.com/missing' },
    {},
    { fetchImpl: async () => new Response('Not Found', { status: 404 }) }
  );
  assert.equal(http404.ok, false);
  assert.equal(http404.status, 404);
  assert.equal(http404.error, 'WEB_HTTP_404');
  assert.equal(http404.verifiedExecution, false);

  // Unverified pc_open_url / pc_open_file outcomes or heartbeat-only responses MUST be downgraded to not_verified
  const missingReceiptUrl = toolReceiptForOutcome('pc_open_url', {
    action: 'open_url',
    success: true
  });
  assert.equal(missingReceiptUrl.status, 'not_verified');
  assert.equal(unresolvedToolOutcome([missingReceiptUrl], 'sk')?.execution_status, 'failed');

  const heartbeatOnly = toolReceiptForOutcome('pc_open_file', {
    bridgeStatus: 'HEARTBEAT_OBSERVED',
    executionAvailable: false,
    verifiedExecution: false
  });
  assert.equal(heartbeatOnly.status, 'not_verified');
  assert.equal(unresolvedToolOutcome([heartbeatOnly], 'sk')?.execution_status, 'failed');
});

test('Category 3 (Unavailable / Offline): refuses to simulate when PC Bridge or tool is unavailable and enforces directives', async () => {
  // Without pc_open_url or pc_open_file in active tools, directChatTool does not fake a route
  assert.equal(directChatTool('otvor stránku https://auru.space', ['calculate']), null);
  assert.equal(directChatTool('otvor súbor notes.md', ['calculate']), null);

  // Offline PC Bridge reports honest unavailability for both local file and browser open
  const offlineFile = await skillRegistry.execute('openLocalFile', { relativePath: 'notes.md', deviceId: 'pc-1' }, {});
  assert.equal(offlineFile.ok, false);
  assert.equal(offlineFile.error, 'PC_BRIDGE_OFFLINE_OR_UNAVAILABLE');
  assert.equal(offlineFile.executionAvailable, false);
  assert.equal(offlineFile.verifiedExecution, false);

  const offlineBrowser = await skillRegistry.execute('openWebPage', { url: 'https://auru.space', mode: 'open_browser' }, {});
  assert.equal(offlineBrowser.ok, false);
  assert.equal(offlineBrowser.error, 'PC_BRIDGE_OFFLINE_OR_UNAVAILABLE');
  assert.equal(offlineBrowser.executionAvailable, false);
  assert.equal(offlineBrowser.verifiedExecution, false);

  // Anti-simulation rules are wired into all prompt builders
  assert.match(ANTI_SIMULATION_DIRECTIVE, /HEARTBEAT IS NOT EXECUTION/);
  assert.match(ANTI_SIMULATION_DIRECTIVE, /verifiedExecution === true/);
  assert.ok(COMMUNICATION_STYLE.includes(ANTI_SIMULATION_DIRECTIVE));
  assert.ok(buildConversationalPrompt({ language: 'sk' }).includes(ANTI_SIMULATION_DIRECTIVE));
  assert.ok(fastChatInstructions('sk', ['web_fetch'], { web_fetch: 'Fetch URL' }).includes(ANTI_SIMULATION_DIRECTIVE));
});
