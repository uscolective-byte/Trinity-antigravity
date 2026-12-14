import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const DEVICE_ID_RE = /^[a-zA-Z0-9._-]{1,64}$/;

export const ALLOWED_FILE_EXTENSIONS = Object.freeze(
  new Set(['.txt', '.md', '.json', '.csv', '.log', '.pdf'])
);

export const BLOCKED_EXECUTABLE_EXTENSIONS = Object.freeze(
  new Set([
    '.exe', '.bat', '.cmd', '.ps1', '.vbs', '.msi', '.scr', '.com', '.pif',
    '.sh', '.bash', '.zsh', '.js', '.mjs', '.cjs', '.jar', '.app', '.dmg',
    '.lnk', '.reg', '.dll'
  ])
);

const DEFAULT_TIMEOUT_MS = 10_000;

function isWithinRoot(rootReal, targetReal) {
  const rel = path.relative(rootReal, targetReal);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function normalizeExtensionSet(extensions) {
  if (!extensions) return ALLOWED_FILE_EXTENSIONS;
  const set = new Set();
  for (const ext of extensions) {
    const clean = String(ext || '').trim().toLowerCase();
    if (!clean.startsWith('.') || BLOCKED_EXECUTABLE_EXTENSIONS.has(clean)) continue;
    set.add(clean);
  }
  return set;
}

function defaultOsOpenCommand(resolvedPath, platform = process.platform) {
  if (platform === 'win32') {
    return { command: 'cmd.exe', args: ['/c', 'start', '', resolvedPath] };
  }
  if (platform === 'darwin') {
    return { command: 'open', args: [resolvedPath] };
  }
  return { command: 'xdg-open', args: [resolvedPath] };
}

export async function defaultOsOpener(resolvedPath, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const { command, args } = defaultOsOpenCommand(resolvedPath);
  await execFileAsync(command, args, {
    timeout: timeoutMs,
    windowsHide: true,
    shell: false
  });
  return { ok: true, command };
}

/**
 * Strictly validates a requested file path against canonical allowlisted roots,
 * blocking traversal (`..`), symlink escapes, directories, and unsafe extensions.
 */
export async function validateOpenLocalFilePath({
  relativePath,
  allowedRoots,
  allowedExtensions
} = {}) {
  if (typeof relativePath !== 'string') {
    return { ok: false, error: 'PATH_NOT_ALLOWED_OR_MISSING' };
  }
  const trimmed = relativePath.trim();
  if (!trimmed || trimmed.length > 500 || /[\0\r\n]/.test(trimmed)) {
    return { ok: false, error: 'PATH_NOT_ALLOWED_OR_MISSING' };
  }
  if (path.isAbsolute(trimmed) || /^[a-zA-Z]:[\\/]/.test(trimmed)) {
    return { ok: false, error: 'PATH_NOT_ALLOWED_OR_MISSING' };
  }
  const segments = trimmed.split(/[\\/]+/);
  if (segments.some(seg => seg === '..' || seg === '')) {
    return { ok: false, error: 'PATH_NOT_ALLOWED_OR_MISSING' };
  }

  const ext = path.extname(trimmed).toLowerCase();
  if (!ext || BLOCKED_EXECUTABLE_EXTENSIONS.has(ext)) {
    return { ok: false, error: 'EXTENSION_NOT_ALLOWED' };
  }
  const allowedExtSet = normalizeExtensionSet(allowedExtensions);
  if (!allowedExtSet.has(ext)) {
    return { ok: false, error: 'EXTENSION_NOT_ALLOWED' };
  }

  if (!Array.isArray(allowedRoots) || allowedRoots.length === 0) {
    return { ok: false, error: 'NO_ALLOWED_ROOTS', executionAvailable: false };
  }

  for (const rawRoot of allowedRoots) {
    if (typeof rawRoot !== 'string' || !rawRoot.trim()) continue;
    let rootReal;
    try {
      rootReal = await fs.realpath(path.resolve(rawRoot));
    } catch {
      continue;
    }

    const candidate = path.resolve(rootReal, trimmed);
    if (!isWithinRoot(rootReal, candidate)) {
      continue;
    }

    let targetReal;
    try {
      targetReal = await fs.realpath(candidate);
    } catch {
      continue;
    }

    if (!isWithinRoot(rootReal, targetReal)) {
      return { ok: false, error: 'PATH_NOT_ALLOWED_OR_MISSING' };
    }

    const realExt = path.extname(targetReal).toLowerCase();
    if (!realExt || BLOCKED_EXECUTABLE_EXTENSIONS.has(realExt) || !allowedExtSet.has(realExt)) {
      return { ok: false, error: 'EXTENSION_NOT_ALLOWED' };
    }

    let stat;
    try {
      stat = await fs.stat(targetReal);
    } catch {
      continue;
    }

    if (!stat.isFile()) {
      return { ok: false, error: 'PATH_NOT_ALLOWED_OR_MISSING' };
    }

    return {
      ok: true,
      resolvedPath: targetReal,
      rootPath: rootReal,
      extension: realExt,
      sizeBytes: stat.size
    };
  }

  return { ok: false, error: 'PATH_NOT_ALLOWED_OR_MISSING' };
}

/**
 * Bounded, auditable local file opener for PC-Bridge-V3.
 * Never simulates execution: verifiedExecution is true ONLY after the opener succeeds.
 */
export async function openLocalFileHandler({
  relativePath,
  deviceId = 'pc-1',
  allowedRoots = [],
  allowedExtensions,
  opener = defaultOsOpener,
  auditLogger = null,
  timeoutMs = DEFAULT_TIMEOUT_MS
} = {}) {
  const timestamp = new Date().toISOString();
  const emitAudit = (entry) => {
    if (typeof auditLogger === 'function') {
      try { auditLogger({ timestamp, action: 'open_file', deviceId, relativePath: String(relativePath ?? ''), ...entry }); } catch {}
    }
  };

  if (typeof deviceId !== 'string' || !DEVICE_ID_RE.test(deviceId)) {
    const res = {
      ok: false,
      action: 'open_file',
      deviceId: null,
      error: 'INVALID_DEVICE_ID',
      executionAvailable: false,
      verifiedExecution: false
    };
    emitAudit({ ok: false, error: res.error, verifiedExecution: false });
    return res;
  }

  if (typeof opener !== 'function') {
    const res = {
      ok: false,
      action: 'open_file',
      deviceId,
      error: 'EXECUTOR_UNAVAILABLE',
      executionAvailable: false,
      verifiedExecution: false
    };
    emitAudit({ ok: false, error: res.error, verifiedExecution: false });
    return res;
  }

  const check = await validateOpenLocalFilePath({ relativePath, allowedRoots, allowedExtensions });
  if (!check.ok) {
    const res = {
      ok: false,
      action: 'open_file',
      deviceId,
      error: check.error,
      executionAvailable: check.executionAvailable ?? true,
      verifiedExecution: false
    };
    emitAudit({ ok: false, error: res.error, verifiedExecution: false });
    return res;
  }

  const boundedTimeout = Math.max(500, Math.min(Number(timeoutMs) || DEFAULT_TIMEOUT_MS, 30_000));
  let timer;
  try {
    const execResult = await Promise.race([
      Promise.resolve(opener(check.resolvedPath, { timeoutMs: boundedTimeout, deviceId })),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('OPEN_TIMEOUT')), boundedTimeout);
      })
    ]);

    if (execResult && execResult.ok === false) {
      const res = {
        ok: false,
        action: 'open_file',
        deviceId,
        resolvedPath: check.resolvedPath,
        error: 'OPEN_FAILED',
        detail: String(execResult.error || 'Opener returned ok:false'),
        executionAvailable: true,
        verifiedExecution: false
      };
      emitAudit({ ok: false, error: res.error, resolvedPath: check.resolvedPath, verifiedExecution: false });
      return res;
    }

    const receiptId = `open-file:${crypto.randomUUID()}`;
    const res = {
      ok: true,
      action: 'open_file',
      deviceId,
      resolvedPath: check.resolvedPath,
      executionAvailable: true,
      verifiedExecution: true,
      receiptId
    };
    emitAudit({ ok: true, resolvedPath: check.resolvedPath, receiptId, verifiedExecution: true });
    return res;
  } catch (err) {
    const code = err?.message === 'OPEN_TIMEOUT' ? 'OPEN_TIMEOUT' : 'OPEN_FAILED';
    const res = {
      ok: false,
      action: 'open_file',
      deviceId,
      resolvedPath: check.resolvedPath,
      error: code,
      detail: String(err?.message || 'Failed to launch file opener'),
      executionAvailable: true,
      verifiedExecution: false
    };
    emitAudit({ ok: false, error: code, resolvedPath: check.resolvedPath, verifiedExecution: false });
    return res;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
