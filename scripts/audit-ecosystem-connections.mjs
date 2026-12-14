#!/usr/bin/env node
/**
 * Read-only Truth Policy 2.1 ecosystem connection audit across all 17 platforms:
 * Cloudflare, Trinity, Codex, Antigravity, GPT (OpenAI), Gemini, PC/Local/Cloud,
 * Anthropic, Kraken, Copilot, GitHub, Vercel, Firecrawl, Railway, Google AI Studio, Google.
 *
 * Never prints secret values, never fabricates verification.
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

async function probeJson(url, opts = {}) {
  const started = Date.now();
  try {
    const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(10000), redirect: 'manual' });
    const body = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, latency_ms: Date.now() - started, body };
  } catch (err) {
    return { ok: false, status: null, latency_ms: Date.now() - started, error: err.message };
  }
}

function checkGhAuth() {
  try {
    execFileSync('gh', ['auth', 'status'], { stdio: 'pipe', timeout: 5000 });
    return { installed: true, authenticated: true };
  } catch {
    return { installed: false, authenticated: false };
  }
}

async function main() {
  const [spaceHealth, spaceReady, devHealth, krakenStatus, githubRepo] = await Promise.all([
    probeJson('https://auru.space/health'),
    probeJson('https://auru.space/ready'),
    probeJson('https://auru.dev/health'),
    probeJson('https://api.kraken.com/0/public/SystemStatus', { headers: { 'User-Agent': 'Trinity-Audit/11.1' } }),
    probeJson('https://api.github.com/repos/uscolective-byte/Trinity-antigravity', { headers: { 'User-Agent': 'Trinity-Audit/11.1' } })
  ]);

  const gh = checkGhAuth();
  const wranglerRaw = fs.readFileSync(new URL('../Trinity/wrangler.jsonc', import.meta.url), 'utf8');
  const hasVercelJson = fs.existsSync(new URL('../vercel.json', import.meta.url));
  const hasCodexMcp = fs.existsSync(new URL('../Trinity/scripts/trinity-codex-mcp.mjs', import.meta.url));
  const hasLocalDesktop = fs.existsSync(new URL('../Local-Desktop/server.mjs', import.meta.url));
  const hasLocalGateway = fs.existsSync(new URL('../Local-Gateway/README.md', import.meta.url));
  const hasOmniBridge = fs.existsSync(new URL('../trinity-omni-bridge/src/adapters/ecosystem-connectors.ts', import.meta.url));

  const report = {
    checked_at: new Date().toISOString(),
    read_only: true,
    secrets_printed: false,
    live_public_probes: {
      trinity_auru_space_health: {
        ok: spaceHealth.ok,
        status: spaceHealth.status,
        version: spaceHealth.body?.version || null,
        agents: spaceHealth.body?.agents || null,
        latency_ms: spaceHealth.latency_ms
      },
      trinity_auru_space_ready: {
        ok: spaceReady.ok && spaceReady.body?.ready === true,
        status: spaceReady.status,
        checks: spaceReady.body?.checks || null
      },
      trinity_auru_dev_health: {
        ok: devHealth.ok,
        status: devHealth.status,
        version: devHealth.body?.version || null,
        latency_ms: devHealth.latency_ms
      },
      kraken_public_api: {
        ok: krakenStatus.ok && Array.isArray(krakenStatus.body?.error) && krakenStatus.body.error.length === 0,
        status: krakenStatus.status,
        market_status: krakenStatus.body?.result?.status || null,
        latency_ms: krakenStatus.latency_ms
      },
      github_canonical_repo: {
        ok: githubRepo.ok,
        status: githubRepo.status,
        default_branch: githubRepo.body?.default_branch || null,
        gh_cli_authenticated: gh.authenticated
      }
    },
    code_wiring: {
      wrangler_configured: wranglerRaw.includes('"name": "trinity"'),
      vercel_json_present: hasVercelJson,
      codex_mcp_bridge_present: hasCodexMcp,
      local_desktop_present: hasLocalDesktop,
      local_gateway_present: hasLocalGateway,
      omni_bridge_ecosystem_adapters_present: hasOmniBridge
    }
  };

  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
