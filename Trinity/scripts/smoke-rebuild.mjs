// Fixed targets only. Never log response bodies, redirect URLs or Access credentials.
import { handbookRevision } from '../../packages/trinity-v2/src/lib/rebuild-knowledge.mjs';

const targets = new Map([
  ['stage', ['https://auru.dev/trinity-rebuild/', 'STAGE_CF_AUTHORIZATION']],
  ['portal', ['https://auru.space/', 'PORTAL_CF_AUTHORIZATION']],
]);
const target = targets.get(process.argv[2]);
if (!target) throw new Error('Expected stage or portal');
const [base, credential] = target;
const session = process.env[credential];
const checks = [
  ['anonymous', 'handbook', async r => [401, 403].includes(r.status) ||
    (r.status === 302 && new URL(r.headers.get('location'), base).hostname.endsWith('.cloudflareaccess.com'))],
  ['capabilities', 'api/capabilities', async r => {
    const body = await r.json();
    return body.profile?.memoryImported === false && body.profile.liveExecution === false &&
      Array.isArray(body.actionReceipts) && body.actionReceipts.length === 0;
  }],
  ['handbook', 'handbook', async r => (await r.text()).includes(handbookRevision)],
  ['chat', 'api/chat', async r => {
    const body = await r.json();
    return body.status === 'handbook-text' && body.source?.revision === handbookRevision &&
      body.text.includes('not-executed') && Array.isArray(body.actionReceipts) && !body.actionReceipts.length;
  }],
  ['bridge', 'api/bridge/status', async r => {
    const body = await r.json();
    if (body.executionAvailable !== false || body.scope !== 'heartbeat-only') return false;
    const age = Date.now() - Date.parse(body.observedAt);
    return body.status === 'recent-signal' && age >= 0 && age <= 90000;
  }],
];
for (const [name, path, validate] of checks) {
  const anonymous = name === 'anonymous';
  const headers = {};
  if (!anonymous && session) headers.cookie = 'CF_Authorization=' + session;
  const options = { headers, redirect: 'manual', signal: AbortSignal.timeout(8000) };
  if (name === 'chat') {
    headers.origin = new URL(base).origin;
    headers['content-type'] = 'application/json';
    options.method = 'POST';
    options.body = JSON.stringify({ message: 'Ako fungujú tikety?' });
  }
  try {
    const response = await fetch(new URL(path, base), options);
    const ok = (anonymous || (session && response.status === 200)) && await validate(response);
    console.log(name, response.status, ok ? 'PASS' : 'UNVERIFIED');
    if (!ok) process.exitCode = 1;
  } catch {
    console.log(name, 'UNVERIFIED');
    process.exitCode = 1;
  }
}
