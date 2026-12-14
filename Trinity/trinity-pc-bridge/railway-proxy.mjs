import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MCP_METHODS = new Set(['initialize', 'notifications/initialized', 'ping', 'tools/list', 'tools/call']);
const PC_TOOLS = new Set(['pc_status', 'pc_workspace_list', 'pc_workspace_read']);
const MAX_REQUEST_BYTES = 64_000;
const MAX_RESPONSE_BYTES = 1_000_000;

function tokenMatches(request, expected) {
  const supplied = request.headers.authorization?.replace(/^Bearer\s+/i, '').trim() || '';
  return Boolean(supplied) && supplied.length <= 2048 &&
    timingSafeEqual(createHash('sha256').update(supplied).digest(), createHash('sha256').update(expected).digest());
}

function sendJson(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(body);
}

function sendMcpError(response, id, code, message) {
  sendJson(response, 200, { jsonrpc: '2.0', id: id ?? null, error: { code, message } });
}

async function readJson(request, maxBytes) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error('Request body exceeds the allowed size.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 });
  }
}

export function createRailwayProxyServer({
  clientToken = process.env.TRINITY_MCP_CLIENT_TOKEN,
  agentToken = process.env.TRINITY_MCP_AGENT_TOKEN,
  requestTimeoutMs = 30_000,
  agentWaitMs = 20_000,
  agentOfflineAfterMs = 45_000,
  maxPending = 100
} = {}) {
  if (typeof clientToken !== 'string' || clientToken.length < 32) throw new Error('TRINITY_MCP_CLIENT_TOKEN must contain at least 32 characters.');
  if (typeof agentToken !== 'string' || agentToken.length < 32) throw new Error('TRINITY_MCP_AGENT_TOKEN must contain at least 32 characters.');
  if (clientToken === agentToken) throw new Error('MCP client and agent tokens must be different.');

  const pending = new Map();
  const queue = [];
  const agentWaiters = [];
  let lastAgentSeenAt = 0;

  function resolveMcpWaiter(entry) {
    while (agentWaiters.length) {
      const waiter = agentWaiters.shift();
      if (!waiter.active) continue;
      waiter.active = false;
      clearTimeout(waiter.timer);
      waiter.resolve(entry);
      return;
    }
    queue.push(entry);
  }

  function takeNextRequest() {
    while (queue.length) {
      const entry = queue.shift();
      if (pending.has(entry.request_id)) return Promise.resolve(entry);
    }
    return new Promise(resolve => {
      const waiter = { active: true, resolve, timer: null };
      waiter.timer = setTimeout(() => {
        waiter.active = false;
        resolve(null);
      }, agentWaitMs);
      agentWaiters.push(waiter);
    });
  }

  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    try {
      if (request.method === 'GET' && url.pathname === '/health') {
        const connected = Date.now() - lastAgentSeenAt < agentOfflineAfterMs;
        return sendJson(response, 200, {
          service: 'trinity-pc-mcp-railway',
          status: 'ready',
          pc_agent_connected: connected,
          checked_at: new Date().toISOString()
        });
      }

      if (url.pathname === '/mcp') {
        if (request.method !== 'POST') {
          response.writeHead(405, { Allow: 'POST', 'Cache-Control': 'no-store' });
          return response.end();
        }
        if (!tokenMatches(request, clientToken)) return sendJson(response, 401, { error: 'Invalid MCP client credential.' });
        if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) {
          return sendJson(response, 415, { error: 'MCP endpoint accepts application/json only.' });
        }

        const message = await readJson(request, MAX_REQUEST_BYTES);
        if (!message || typeof message !== 'object' || Array.isArray(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
          return sendMcpError(response, null, -32600, 'Invalid JSON-RPC request.');
        }
        if (message.method === 'notifications/initialized' && message.id === undefined) {
          response.writeHead(202, { 'Cache-Control': 'no-store' });
          return response.end();
        }
        if (message.id === undefined || !['string', 'number'].includes(typeof message.id)) {
          return sendMcpError(response, null, -32600, 'MCP requests must include a JSON-RPC id.');
        }
        if (!MCP_METHODS.has(message.method)) return sendMcpError(response, message.id, -32601, 'Method is not available on the PC MCP tunnel.');
        if (message.method === 'tools/call' && !PC_TOOLS.has(message.params?.name)) {
          return sendMcpError(response, message.id, -32602, 'Tool is not available on the PC MCP tunnel.');
        }
        if (pending.size >= maxPending) return sendJson(response, 503, { error: 'MCP request queue is full.' });

        const requestId = randomUUID();
        const entry = {
          request_id: requestId,
          message,
          protocol_version: request.headers['mcp-protocol-version'] || null
        };
        const result = await new Promise(resolve => {
          const timer = setTimeout(() => {
            pending.delete(requestId);
            resolve(null);
          }, requestTimeoutMs);
          pending.set(requestId, {
            message,
            complete(value) {
              clearTimeout(timer);
              pending.delete(requestId);
              resolve(value);
            }
          });
          resolveMcpWaiter(entry);
        });
        if (!result) {
          return sendJson(response, 503, {
            jsonrpc: '2.0',
            id: message.id,
            error: { code: -32002, message: 'PC MCP agent did not respond before the timeout.' }
          });
        }
        if (result.status === 202) {
          response.writeHead(202, { 'Cache-Control': 'no-store' });
          return response.end();
        }
        return sendJson(response, 200, result.body);
      }

      if (url.pathname === '/agent/next') {
        if (request.method !== 'GET') {
          response.writeHead(405, { Allow: 'GET', 'Cache-Control': 'no-store' });
          return response.end();
        }
        if (!tokenMatches(request, agentToken)) return sendJson(response, 401, { error: 'Invalid PC agent credential.' });
        lastAgentSeenAt = Date.now();
        const entry = await takeNextRequest();
        if (!entry) {
          response.writeHead(204, { 'Cache-Control': 'no-store' });
          return response.end();
        }
        return sendJson(response, 200, entry);
      }

      if (url.pathname === '/agent/respond') {
        if (request.method !== 'POST') {
          response.writeHead(405, { Allow: 'POST', 'Cache-Control': 'no-store' });
          return response.end();
        }
        if (!tokenMatches(request, agentToken)) return sendJson(response, 401, { error: 'Invalid PC agent credential.' });
        lastAgentSeenAt = Date.now();
        const input = await readJson(request, MAX_RESPONSE_BYTES);
        const current = typeof input?.request_id === 'string' ? pending.get(input.request_id) : null;
        if (!current) return sendJson(response, 404, { error: 'MCP request is no longer pending.' });
        if (input.status === 202 && input.body === null) {
          current.complete({ status: 202 });
          return sendJson(response, 200, { accepted: true });
        }
        if (input.status !== 200 || !input.body || input.body.jsonrpc !== '2.0' || input.body.id !== current.message.id) {
          return sendJson(response, 400, { error: 'MCP agent response does not match the pending request.' });
        }
        current.complete({ status: 200, body: input.body });
        return sendJson(response, 200, { accepted: true });
      }

      return sendJson(response, 404, { error: 'Route not found.' });
    } catch (error) {
      if (response.headersSent) return response.destroy();
      return sendJson(response, error.status || 500, { error: error.message || 'Internal MCP proxy error.' });
    }
  });

  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === resolve(process.argv[1]).toLowerCase()) {
  const port = Number(process.env.PORT) || 7880;
  const server = createRailwayProxyServer();
  server.listen(port, '0.0.0.0', () => console.log(JSON.stringify({ event: 'railway_mcp_proxy_ready', port })));
}
