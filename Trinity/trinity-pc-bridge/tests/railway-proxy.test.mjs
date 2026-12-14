import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSystemBridgeServer } from '../../../Local-Gateway/src/system-bridge.mjs';
import { createRailwayProxyServer } from '../railway-proxy.mjs';
import { createLocalMcpForwarder, runRailwayAgent } from '../railway-agent.mjs';

const clientToken = 'fixture-client-token-' + 'c'.repeat(40);
const agentToken = 'fixture-agent-token-' + 'a'.repeat(40);

async function withServer(run, options = {}) {
  const server = createRailwayProxyServer({
    clientToken,
    agentToken,
    requestTimeoutMs: 200,
    agentWaitMs: 100,
    ...options
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(origin);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('Railway proxy rejects missing credentials and exposes no secret in health', async () => {
  await withServer(async origin => {
    const health = await fetch(origin + '/health');
    const status = await health.json();
    assert.equal(status.status, 'ready');
    assert.equal(status.pc_agent_connected, false);
    assert.equal(JSON.stringify(status).includes(clientToken), false);
    assert.equal(JSON.stringify(status).includes(agentToken), false);

    const denied = await fetch(origin + '/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    });
    assert.equal(denied.status, 401);
  });
});

test('MCP calls cross the authenticated agent queue and return the matching JSON-RPC response', async () => {
  await withServer(async origin => {
    const requestBody = { jsonrpc: '2.0', id: 'mcp-1', method: 'tools/call', params: { name: 'pc_status', arguments: {} } };
    const clientRequest = fetch(origin + '/mcp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientToken}`, 'Content-Type': 'application/json', 'MCP-Protocol-Version': '2025-03-26' },
      body: JSON.stringify(requestBody)
    });

    const next = await fetch(origin + '/agent/next', { headers: { Authorization: `Bearer ${agentToken}` } });
    assert.equal(next.status, 200);
    const entry = await next.json();
    assert.equal(entry.message.id, 'mcp-1');
    assert.equal(entry.protocol_version, '2025-03-26');

    const mcpResponse = { jsonrpc: '2.0', id: 'mcp-1', result: { content: [{ type: 'text', text: '{"status":"ONLINE"}' }] } };
    const submitted = await fetch(origin + '/agent/respond', {
      method: 'POST',
      headers: { Authorization: `Bearer ${agentToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ request_id: entry.request_id, status: 200, body: mcpResponse })
    });
    assert.equal(submitted.status, 200);
    assert.equal((await submitted.json()).accepted, true);

    const response = await clientRequest;
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), mcpResponse);
  });
});

test('proxy rejects non-PC tools before queueing work', async () => {
  await withServer(async origin => {
    const denied = await fetch(origin + '/mcp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'execute_shell', arguments: { command: 'whoami' } } })
    });
    assert.equal(denied.status, 200);
    assert.equal((await denied.json()).error.code, -32602);
    const noWork = await fetch(origin + '/agent/next', { headers: { Authorization: `Bearer ${agentToken}` } });
    assert.equal(noWork.status, 204);
  });
});

test('local MCP forwarder only accepts loopback destinations and sends the bridge token', async () => {
  assert.throws(() => createLocalMcpForwarder({ localUrl: 'https://remote.example/mcp', bridgeToken: 'x'.repeat(40) }), /loopback/);
  let forwarded;
  const forward = createLocalMcpForwarder({
    bridgeToken: 'local-bridge-token-' + 'b'.repeat(40),
    fetcher: async (url, options) => {
      forwarded = { url, options };
      return Response.json({ jsonrpc: '2.0', id: 3, result: { tools: [] } });
    }
  });
  const result = await forward({ message: { jsonrpc: '2.0', id: 3, method: 'tools/list' }, protocol_version: '2025-03-26' });
  assert.equal(forwarded.url, 'http://127.0.0.1:7788/mcp');
  assert.equal(forwarded.options.headers['X-Trinity-Bridge-Token'], 'local-bridge-token-' + 'b'.repeat(40));
  assert.equal(forwarded.options.headers['MCP-Protocol-Version'], '2025-03-26');
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { jsonrpc: '2.0', id: 3, result: { tools: [] } });
});

test('Railway proxy, outbound agent and local System Bridge complete a real read-only MCP call', async () => {
  const fixtureRoot = mkdtempSync(path.join(os.tmpdir(), 'trinity-railway-mcp-'));
  const dataDir = path.join(fixtureRoot, 'data');
  const fixtureContent = JSON.stringify({ fixture: 'local-pc-mcp' });
  writeFileSync(path.join(fixtureRoot, 'readme.json'), fixtureContent);
  const bridgeToken = 'fixture-local-bridge-token-' + 'b'.repeat(40);
  const previousBridgeToken = process.env.TRINITY_BRIDGE_TOKEN;
  process.env.TRINITY_BRIDGE_TOKEN = bridgeToken;
  const localServer = await createSystemBridgeServer({ dataDir, workspaceRoot: fixtureRoot });
  const proxy = createRailwayProxyServer({ clientToken, agentToken, requestTimeoutMs: 5000, agentWaitMs: 100 });
  const controller = new AbortController();
  await new Promise(resolve => localServer.listen(0, '127.0.0.1', resolve));
  await new Promise(resolve => proxy.listen(0, '127.0.0.1', resolve));
  const localUrl = `http://127.0.0.1:${localServer.address().port}/mcp`;
  const proxyOrigin = `http://127.0.0.1:${proxy.address().port}`;
  const railwayOrigin = 'https://trinity-mcp-fixture.up.railway.app';
  const fetcher = (url, options) => fetch(String(url).replace(railwayOrigin, proxyOrigin), options);
  const agent = runRailwayAgent({
    railwayUrl: railwayOrigin,
    agentToken,
    forward: createLocalMcpForwarder({ localUrl, bridgeToken }),
    fetcher,
    signal: controller.signal
  });

  try {
    const body = { jsonrpc: '2.0', id: 77, method: 'tools/call', params: { name: 'pc_workspace_read', arguments: { path: 'readme.json' } } };
    const response = await fetch(proxyOrigin + '/mcp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.id, 77);
    assert.equal(result.result.isError, false);
    assert.equal(JSON.parse(result.result.content[0].text).content, fixtureContent);
  } finally {
    controller.abort();
    await agent;
    await Promise.all([
      new Promise(resolve => proxy.close(resolve)),
      new Promise(resolve => localServer.close(resolve))
    ]);
    if (previousBridgeToken === undefined) delete process.env.TRINITY_BRIDGE_TOKEN;
    else process.env.TRINITY_BRIDGE_TOKEN = previousBridgeToken;
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});
