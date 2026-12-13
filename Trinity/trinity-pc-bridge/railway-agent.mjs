import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

function loadEnvFile() {
  try {
    for (const line of readFileSync(resolve(here, '.env'), 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z_][A-Z0-9_]*)=(.*)$/);
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function getRailwayUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('TRINITY_RAILWAY_URL must be an HTTPS origin without credentials or a path.');
  }
  return url.origin;
}

function getLocalMcpUrl(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username || url.password || url.search || url.hash) {
    throw new Error('TRINITY_LOCAL_MCP_URL must point to a loopback MCP endpoint.');
  }
  return url.toString();
}

export function createLocalMcpForwarder({
  localUrl = process.env.TRINITY_LOCAL_MCP_URL || 'http://127.0.0.1:7788/mcp',
  bridgeToken = process.env.TRINITY_BRIDGE_TOKEN || process.env.TRINITY_LOCAL_TOKEN,
  fetcher = globalThis.fetch
} = {}) {
  const target = getLocalMcpUrl(localUrl);
  if (typeof bridgeToken !== 'string' || bridgeToken.length < 32) throw new Error('TRINITY_BRIDGE_TOKEN or TRINITY_LOCAL_TOKEN must contain at least 32 characters.');

  return async entry => {
    const response = await fetcher(target, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Trinity-Bridge-Token': bridgeToken,
        ...(entry.protocol_version ? { 'MCP-Protocol-Version': entry.protocol_version } : {})
      },
      body: JSON.stringify(entry.message),
      redirect: 'error',
      signal: AbortSignal.timeout(35_000)
    });
    if (response.status === 202) return { status: 202, body: null };
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 1_000_000) throw new Error('Local MCP response exceeds the allowed size.');
    if (!response.ok) throw new Error(`Local MCP returned HTTP ${response.status}.`);
    let body;
    try {
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new Error('Local MCP returned invalid JSON.');
    }
    if (body?.jsonrpc !== '2.0' || body.id !== entry.message.id) throw new Error('Local MCP response id does not match the request.');
    return { status: 200, body };
  };
}

export async function runRailwayAgent({
  railwayUrl = process.env.TRINITY_RAILWAY_URL,
  agentToken = process.env.TRINITY_MCP_AGENT_TOKEN,
  forward = createLocalMcpForwarder(),
  fetcher = globalThis.fetch,
  signal
} = {}) {
  if (!railwayUrl || !agentToken || agentToken.length < 32) throw new Error('TRINITY_RAILWAY_URL and a 32-character TRINITY_MCP_AGENT_TOKEN are required.');
  const baseUrl = getRailwayUrl(railwayUrl);
  const headers = { Authorization: `Bearer ${agentToken}` };

  while (!signal?.aborted) {
    try {
      const next = await fetcher(`${baseUrl}/agent/next`, {
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(30_000)
      });
      if (next.status === 204) continue;
      if (!next.ok) throw new Error(`Railway agent poll failed with HTTP ${next.status}.`);
      const entry = await next.json();
      let result;
      try {
        result = await forward(entry);
      } catch {
        result = {
          status: 200,
          body: {
            jsonrpc: '2.0',
            id: entry.message?.id ?? null,
            error: { code: -32001, message: 'The local PC MCP endpoint is unavailable or returned an invalid response.' }
          }
        };
      }
      const submitted = await fetcher(`${baseUrl}/agent/respond`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: entry.request_id, ...result }),
        redirect: 'error',
        signal: AbortSignal.timeout(10_000)
      });
      if (!submitted.ok) throw new Error(`Railway response submission failed with HTTP ${submitted.status}.`);
    } catch (error) {
      if (signal?.aborted) break;
      console.error(JSON.stringify({ event: 'railway_agent_retry', message: error.message }));
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === resolve(process.argv[1]).toLowerCase()) {
  loadEnvFile();
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  runRailwayAgent({ signal: controller.signal }).catch(error => {
    console.error(JSON.stringify({ event: 'railway_agent_start_failed', message: error.message }));
    process.exitCode = 1;
  });
}
