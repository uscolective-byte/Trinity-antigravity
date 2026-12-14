import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openLocalFileHandler, validateOpenLocalFilePath } from './open-local-file.mjs';

test('openLocalFileHandler opens valid allowlisted file, emits audit record, and verifies execution', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'trinity-open-file-'));
  try {
    await fs.mkdir(path.join(root, 'docs'), { recursive: true });
    const filePath = path.join(root, 'docs', 'notes.md');
    await fs.writeFile(filePath, '# Trinity Notes\n', 'utf8');

    const openedPaths = [];
    const auditLog = [];

    const result = await openLocalFileHandler({
      relativePath: 'docs/notes.md',
      deviceId: 'pc-1',
      allowedRoots: [root],
      opener: async (resolved) => {
        openedPaths.push(resolved);
        return { ok: true };
      },
      auditLogger: (entry) => auditLog.push(entry)
    });

    assert.equal(result.ok, true);
    assert.equal(result.action, 'open_file');
    assert.equal(result.deviceId, 'pc-1');
    assert.equal(result.executionAvailable, true);
    assert.equal(result.verifiedExecution, true);
    assert.match(result.receiptId, /^open-file:/);
    assert.equal(openedPaths.length, 1);
    assert.equal(result.resolvedPath, await fs.realpath(filePath));
    assert.equal(auditLog.length, 1);
    assert.equal(auditLog[0].ok, true);
    assert.equal(auditLog[0].verifiedExecution, true);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('openLocalFileHandler rejects traversal, absolute paths, symlink escapes, missing files, and executables', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'trinity-open-root-'));
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'trinity-open-outside-'));
  try {
    const outsideSecret = path.join(outside, 'secret.txt');
    await fs.writeFile(outsideSecret, 'do-not-open', 'utf8');
    await fs.writeFile(path.join(root, 'payload.ps1'), 'Write-Host hi', 'utf8');
    await fs.writeFile(path.join(root, 'run.exe'), 'MZ', 'utf8');
    await fs.mkdir(path.join(root, 'subdir'));
    await fs.symlink(outsideSecret, path.join(root, 'escape.txt'));

    let openerCalls = 0;
    const opener = async () => {
      openerCalls += 1;
      return { ok: true };
    };

    const traversal = await openLocalFileHandler({
      relativePath: '../secret.txt',
      deviceId: 'pc-1',
      allowedRoots: [root],
      opener
    });
    assert.equal(traversal.ok, false);
    assert.equal(traversal.error, 'PATH_NOT_ALLOWED_OR_MISSING');
    assert.equal(traversal.verifiedExecution, false);

    const absolute = await openLocalFileHandler({
      relativePath: outsideSecret,
      deviceId: 'pc-1',
      allowedRoots: [root],
      opener
    });
    assert.equal(absolute.ok, false);
    assert.equal(absolute.error, 'PATH_NOT_ALLOWED_OR_MISSING');
    assert.equal(absolute.verifiedExecution, false);

    const symlinkEscape = await openLocalFileHandler({
      relativePath: 'escape.txt',
      deviceId: 'pc-1',
      allowedRoots: [root],
      opener
    });
    assert.equal(symlinkEscape.ok, false);
    assert.equal(symlinkEscape.error, 'PATH_NOT_ALLOWED_OR_MISSING');
    assert.equal(symlinkEscape.verifiedExecution, false);

    const missing = await openLocalFileHandler({
      relativePath: 'does-not-exist.txt',
      deviceId: 'pc-1',
      allowedRoots: [root],
      opener
    });
    assert.equal(missing.ok, false);
    assert.equal(missing.error, 'PATH_NOT_ALLOWED_OR_MISSING');
    assert.equal(missing.verifiedExecution, false);

    const ps1 = await openLocalFileHandler({
      relativePath: 'payload.ps1',
      deviceId: 'pc-1',
      allowedRoots: [root],
      opener
    });
    assert.equal(ps1.ok, false);
    assert.equal(ps1.error, 'EXTENSION_NOT_ALLOWED');
    assert.equal(ps1.verifiedExecution, false);

    const exe = await openLocalFileHandler({
      relativePath: 'run.exe',
      deviceId: 'pc-1',
      allowedRoots: [root],
      opener
    });
    assert.equal(exe.ok, false);
    assert.equal(exe.error, 'EXTENSION_NOT_ALLOWED');
    assert.equal(exe.verifiedExecution, false);

    const dirCheck = await validateOpenLocalFilePath({
      relativePath: 'subdir',
      allowedRoots: [root]
    });
    assert.equal(dirCheck.ok, false);

    assert.equal(openerCalls, 0, 'opener must NEVER be invoked for rejected paths');
  } finally {
    await fs.rm(root, { recursive: true, force: true });
    await fs.rm(outside, { recursive: true, force: true });
  }
});

test('openLocalFileHandler never fabricates success when executor fails or is unavailable', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'trinity-open-fail-'));
  try {
    await fs.writeFile(path.join(root, 'report.pdf'), '%PDF-1.4', 'utf8');

    const failed = await openLocalFileHandler({
      relativePath: 'report.pdf',
      deviceId: 'pc-1',
      allowedRoots: [root],
      opener: async () => {
        throw new Error('OS opener crashed');
      }
    });
    assert.equal(failed.ok, false);
    assert.equal(failed.error, 'OPEN_FAILED');
    assert.equal(failed.verifiedExecution, false);

    const noExecutor = await openLocalFileHandler({
      relativePath: 'report.pdf',
      deviceId: 'pc-1',
      allowedRoots: [root],
      opener: null
    });
    assert.equal(noExecutor.ok, false);
    assert.equal(noExecutor.error, 'EXECUTOR_UNAVAILABLE');
    assert.equal(noExecutor.executionAvailable, false);
    assert.equal(noExecutor.verifiedExecution, false);

    const noRoots = await openLocalFileHandler({
      relativePath: 'report.pdf',
      deviceId: 'pc-1',
      allowedRoots: [],
      opener: async () => ({ ok: true })
    });
    assert.equal(noRoots.ok, false);
    assert.equal(noRoots.error, 'NO_ALLOWED_ROOTS');
    assert.equal(noRoots.executionAvailable, false);
    assert.equal(noRoots.verifiedExecution, false);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
