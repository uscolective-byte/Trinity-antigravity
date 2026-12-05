import { Env, InvokeRequest, InvokeResponse } from "./types";
import { AdapterRegistry } from "./registry";
import { hasSecretBinding } from "./secrets";
import { trinityMcpAdapter } from "./adapters/trinity-mcp";
import { telegramAdapter, sendTelegramChunked } from "./adapters/telegram";
import { anthropicAdapter } from "./adapters/anthropic";
import { googleGeminiAdapter } from "./adapters/google-gemini";
import { githubAdapter } from "./adapters/github";
import { cloudflareAdapter } from "./adapters/cloudflare";
import { antigravityAdapter, copilotAdapter, metaAiAdapter } from "./adapters/webhook-connectors";
import {
  openaiAdapter,
  vercelAdapter,
  firecrawlAdapter,
  railwayAdapter,
  krakenAdapter,
  codexAdapter,
  pcBridgeAdapter,
  metaModelApiAdapter,
} from "./adapters/ecosystem-connectors";

function createRegistry(): AdapterRegistry {
  return new AdapterRegistry()
    .register(trinityMcpAdapter)
    .register(telegramAdapter)
    .register(anthropicAdapter)
    .register(openaiAdapter)
    .register(googleGeminiAdapter)
    .register(githubAdapter)
    .register(cloudflareAdapter)
    .register(vercelAdapter)
    .register(firecrawlAdapter)
    .register(railwayAdapter)
    .register(krakenAdapter)
    .register(antigravityAdapter)
    .register(copilotAdapter)
    .register(codexAdapter)
    .register(pcBridgeAdapter)
    .register(metaModelApiAdapter)
    .register(metaAiAdapter);
}

function isAuthorized(req: Request, env: Env): boolean {
  if (!env.BRIDGE_AUTH_TOKEN) return true;
  const auth = req.headers.get("Authorization") ?? "";
  const custom = req.headers.get("X-Bridge-Token") ?? "";
  return auth === `Bearer ${env.BRIDGE_AUTH_TOKEN}` || custom === env.BRIDGE_AUTH_TOKEN;
}

function secretsStoreMetadata(env: Env): Record<string, boolean> {
  return {
    OPENAI_SECRET: typeof env.OPENAI_SECRET?.get === "function",
    GOOGLE_SECRET: typeof env.GOOGLE_SECRET?.get === "function",
    GOOGLE_SECRET_ALT: typeof env.GOOGLE_SECRET_ALT?.get === "function",
    GITHUB_SECRET: typeof env.GITHUB_SECRET?.get === "function",
    COPILOT_SECRET: typeof env.COPILOT_SECRET?.get === "function",
    CLOUDFLARE_SECRET: typeof env.CLOUDFLARE_SECRET?.get === "function",
    OLLAMA_SECRET: typeof env.OLLAMA_SECRET?.get === "function",
    TRINITY_SECRET: typeof env.TRINITY_SECRET?.get === "function",
    META_MODEL_SECRET: typeof env.META_MODEL_SECRET?.get === "function",
  };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const registry = createRegistry();

    // CORS preflight
    if (req.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Bridge-Token, X-Trinity-Env",
        },
      });
    }

    // 1. Health check (metadata only — never reads or returns secret values)
    if (url.pathname === "/health") {
      const providers = registry.list(env);
      return Response.json({
        ok: true,
        service: "trinity-omni-bridge",
        version: "2.2.0",
        environment: env.TRINITY_ENV || "production",
        mcpUrl: env.TRINITY_MCP_URL || "https://auru.space/mcp",
        metaModelTeamId: env.META_MODEL_TEAM_ID || "1701245438319479",
        metaModelProjectId: env.META_MODEL_PROJECT_ID || "2233981087543924",
        telegramConnected: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID),
        registeredProvidersCount: providers.length,
        configuredProvidersCount: providers.filter(p => p.configured).length,
        registeredProviders: providers.map(p => p.id),
        configuredProviders: providers.filter(p => p.configured).map(p => p.id),
        secretsStoreBindings: secretsStoreMetadata(env),
        liveVerified: false,
      });
    }

    // Auth gate for non-webhook routes
    if (!url.pathname.startsWith("/webhooks/") && !isAuthorized(req, env)) {
      return Response.json({ ok: false, error: "Unauthorized: Invalid or missing BRIDGE_AUTH_TOKEN" }, { status: 401 });
    }

    // 2. List Providers (metadata only)
    if (url.pathname === "/providers" && req.method === "GET") {
      const providers = registry.list(env);
      return Response.json({
        ok: true,
        count: providers.length,
        configuredCount: providers.filter(p => p.configured).length,
        secretsStoreBindings: secretsStoreMetadata(env),
        providers,
      });
    }

    // 3. Shortcuts: /tools, /fleet, /executions (forwarded to Trinity MCP)
    if (url.pathname === "/tools" && req.method === "GET") {
      try {
        const res = (await trinityMcpAdapter.execute("tools", {}, env)) as any;
        if (url.searchParams.get("notify") === "1") {
          const list = res.tools || [];
          await sendTelegramChunked(
            env,
            `🔧 *Trinity MCP Tools* (${list.length})\n\n` +
              list.map((t: any) => `• \`${t.name}\` — ${(t.description ?? "").slice(0, 80)}`).join("\n")
          );
        }
        return Response.json({ ok: true, count: res.count, tools: res.tools });
      } catch (err) {
        return Response.json({ ok: false, error: (err as Error).message }, { status: 500 });
      }
    }

    if (url.pathname === "/fleet" && req.method === "GET") {
      try {
        const res = await trinityMcpAdapter.execute("fleet", {}, env);
        return Response.json({ ok: true, fleet: res });
      } catch (err) {
        return Response.json({ ok: false, error: (err as Error).message }, { status: 500 });
      }
    }

    if (url.pathname === "/executions" && req.method === "GET") {
      try {
        const limit = Number(url.searchParams.get("limit")) || 10;
        const res = await trinityMcpAdapter.execute("executions", { limit }, env);
        return Response.json({ ok: true, executions: res });
      } catch (err) {
        return Response.json({ ok: false, error: (err as Error).message }, { status: 500 });
      }
    }

    // 4. Universal Unified Invocation: POST /invoke
    if (url.pathname === "/invoke" && req.method === "POST") {
      try {
        const body = (await req.json().catch(() => null)) as InvokeRequest | null;
        if (!body || !body.provider || !body.action) {
          return Response.json(
            { ok: false, error: "Missing required fields: 'provider' and 'action'" },
            { status: 400 }
          );
        }

        const adapter = registry.get(body.provider);
        if (!adapter) {
          return Response.json(
            { ok: false, error: `Provider '${body.provider}' not recognized` },
            { status: 404 }
          );
        }

        const result = await adapter.execute(body.action, body.payload ?? {}, env);

        if (body.notifyTelegram) {
          const summary = `⚡ *Omni-Bridge Executed*\n• *Provider:* \`${body.provider}\`\n• *Action:* \`${body.action}\`\n\n\`\`\`\n${JSON.stringify(result, null, 2).slice(0, 3000)}\n\`\`\``;
          await sendTelegramChunked(env, summary);
        }

        const response: InvokeResponse = {
          ok: true,
          provider: body.provider,
          action: body.action,
          result,
          timestamp: new Date().toISOString(),
        };
        return Response.json(response);
      } catch (err) {
        const errorMsg = (err as Error).message;
        try {
          await sendTelegramChunked(env, `⚠️ *Omni-Bridge Execution Error:*\n\`\`\`\n${errorMsg.slice(0, 1500)}\n\`\`\``);
        } catch {}
        return Response.json(
          { ok: false, error: errorMsg, timestamp: new Date().toISOString() },
          { status: 500 }
        );
      }
    }

    // 5. External Webhook receiver: POST /webhooks/:provider
    if (url.pathname.startsWith("/webhooks/") && req.method === "POST") {
      const providerId = url.pathname.replace("/webhooks/", "").toLowerCase();
      const adapter = registry.get(providerId);
      if (!adapter || !adapter.handleWebhook) {
        return Response.json({ ok: false, error: `No webhook handler for provider '${providerId}'` }, { status: 404 });
      }
      return await adapter.handleWebhook(req, env);
    }

    // 5b. Unified Ecosystem Sync: GET/POST /sync (live parity across auru.space, auru.dev, and all 17 providers)
    if (url.pathname === "/sync" && (req.method === "GET" || req.method === "POST")) {
      const providers = registry.list(env);
      const probeJson = async (target: string) => {
        const t0 = Date.now();
        try {
          const res = await fetch(target, { method: "GET" });
          const data = await res.json().catch(() => null);
          return { ok: res.ok, status: res.status, latency_ms: Date.now() - t0, data };
        } catch (err) {
          return { ok: false, status: 0, latency_ms: Date.now() - t0, error: (err as Error).message };
        }
      };

      const [spaceHealth, devHealth, syncState] = await Promise.all([
        probeJson("https://auru.space/health"),
        probeJson("https://auru.dev/health"),
        probeJson("https://auru.space/api/sync/state"),
      ]);

      const spaceDeploymentId = (spaceHealth.data as any)?.deployment?.id ?? null;
      const devDeploymentId = (devHealth.data as any)?.deployment?.id ?? null;
      const domainsInSync = Boolean(spaceHealth.ok && devHealth.ok && spaceDeploymentId && spaceDeploymentId === devDeploymentId);
      const syncId = `omni-sync:${crypto.randomUUID()}`;
      const syncedAt = new Date().toISOString();

      let stateWritten = false;
      let telegramNotified = false;
      if (req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as { note?: string; notifyTelegram?: boolean };
        try {
          const postRes = await fetch("https://auru.space/api/sync/state", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sync_id: syncId,
              source: "trinity-omni-bridge",
              domains_in_sync: domainsInSync,
              deployment_id: spaceDeploymentId,
              providers_configured: providers.filter(p => p.configured).length,
              providers_registered: providers.length,
              note: body?.note || "Unified ecosystem sync from trinity-omni-bridge",
            }),
          });
          stateWritten = postRes.ok;
        } catch {}

        if (body?.notifyTelegram && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
          try {
            await sendTelegramChunked(
              env,
              `🔄 *Trinity Unified Sync* (\`${syncId}\`)\n` +
              `• Domény: \`auru.space\` + \`auru.dev\` → ${domainsInSync ? "SYNCHRONIZOVANÉ" : "NESYNCHRONIZOVANÉ"}\n` +
              `• Deployment: \`${spaceDeploymentId || "unknown"}\`\n` +
              `• Agenti: \`${(spaceHealth.data as any)?.agents ?? 46}\`\n` +
              `• Provideri: \`${providers.filter(p => p.configured).length}/${providers.length}\``
            );
            telegramNotified = true;
          } catch {}
        }
      }

      return Response.json({
        ok: true,
        sync_id: syncId,
        synced_at: syncedAt,
        service: "trinity-omni-bridge",
        version: "2.2.0",
        domains_in_sync: domainsInSync,
        auru_space: {
          ok: spaceHealth.ok,
          environment: (spaceHealth.data as any)?.environment ?? null,
          deployment_id: spaceDeploymentId,
          agents: (spaceHealth.data as any)?.agents ?? null,
          latency_ms: spaceHealth.latency_ms,
        },
        auru_dev: {
          ok: devHealth.ok,
          environment: (devHealth.data as any)?.environment ?? null,
          deployment_id: devDeploymentId,
          agents: (devHealth.data as any)?.agents ?? null,
          latency_ms: devHealth.latency_ms,
        },
        shared_state_ok: syncState.ok,
        state_written: stateWritten,
        telegram_notified: telegramNotified,
        providers_registered: providers.length,
        providers_configured: providers.filter(p => p.configured).length,
        configured_providers: providers.filter(p => p.configured).map(p => p.id),
      });
    }

    return new Response("Trinity Omni-Bridge v2.2.0 Active. Endpoints: /health, /sync, /providers, /invoke, /tools, /fleet, /executions", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  },

  // 6. Scheduled 15-minute polling cron for Trinity executions
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      (async () => {
        try {
          if (!hasSecretBinding(env.TRINITY_API_KEY, env.TRINITY_SECRET)) return;
          const res = (await trinityMcpAdapter.execute("executions", { limit: 5 }, env)) as any;
          const rawText = res?.content?.[0]?.text;
          const executions = rawText ? JSON.parse(rawText) : Array.isArray(res) ? res : [];
          if (!executions.length) return;

          const fifteenMinutesAgo = Date.now() - 15 * 60 * 1000;
          const fresh = executions.filter((ex: any) => {
            const t = new Date(ex.created_at || ex.timestamp || 0).getTime();
            return t > fifteenMinutesAgo;
          });

          if (fresh.length > 0) {
            const report = fresh
              .map((ex: any) => `• *${ex.intent || "Task"}* [${ex.status || "OK"}]: \`${ex.task || ex.id}\``)
              .join("\n");
            await sendTelegramChunked(env, `⏱ *Trinity Live Update* (${fresh.length} nových úloh)\n\n${report}`);
          }
        } catch (err) {
          console.error("[Cron Polling Error]", err);
        }
      })()
    );
  },
};
