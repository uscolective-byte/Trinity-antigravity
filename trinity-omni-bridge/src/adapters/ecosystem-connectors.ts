import { BridgeAdapter, Env } from "../types";
import { hasSecretBinding, resolveSecret } from "../secrets";

async function signKraken(path: string, postData: string, nonce: string, apiSecretBase64: string): Promise<string> {
  const encoder = new TextEncoder();
  const sha256 = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(`${nonce}${postData}`)));
  const pathBytes = encoder.encode(path);
  const message = new Uint8Array(pathBytes.length + sha256.length);
  message.set(pathBytes, 0);
  message.set(sha256, pathBytes.length);
  const binary = atob(apiSecretBase64);
  const keyBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) keyBytes[i] = binary.charCodeAt(i);
  const hmacKey = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", hmacKey, message));
  let out = "";
  for (let i = 0; i < sig.length; i++) out += String.fromCharCode(sig[i]);
  return btoa(out);
}

export const openaiAdapter: BridgeAdapter = {
  id: "openai",
  name: "OpenAI / GPT Adapter",
  description: "OpenAI Chat Completions and Models API bridge (GPT-4.1 / GPT-4o / o-series)",
  actions: ["chat", "models"],

  isConfigured(env: Env): boolean {
    return hasSecretBinding(env.OPENAI_API_KEY, env.OPENAI_SECRET);
  },

  async execute(action: string, payload: Record<string, unknown>, env: Env): Promise<unknown> {
    const apiKey = await resolveSecret(env.OPENAI_API_KEY, env.OPENAI_SECRET);
    if (!apiKey) throw new Error("Missing OPENAI_API_KEY / OPENAI_SECRET");
    if (action === "models") {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      return await res.json();
    }
    const model = String(payload.model || "gpt-4.1-mini");
    const messages = Array.isArray(payload.messages)
      ? payload.messages
      : [{ role: "user", content: String(payload.prompt || payload.text || "") }];
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model, messages, max_tokens: Number(payload.max_tokens) || 1024 }),
    });
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
    return await res.json();
  },
};

export const vercelAdapter: BridgeAdapter = {
  id: "vercel",
  name: "Vercel Edge Deployments Adapter",
  description: "Vercel REST API integration for projects, deployments, and user verification",
  actions: ["status", "list_projects", "list_deployments"],

  isConfigured(env: Env): boolean {
    return hasSecretBinding(env.VERCEL_TOKEN);
  },

  async execute(action: string, payload: Record<string, unknown>, env: Env): Promise<unknown> {
    const token = await resolveSecret(env.VERCEL_TOKEN);
    if (!token) throw new Error("Missing VERCEL_TOKEN");
    const headers = { Authorization: `Bearer ${token}`, Accept: "application/json" };
    const endpoint =
      action === "list_projects"
        ? "https://api.vercel.com/v9/projects?limit=20"
        : action === "list_deployments"
          ? `https://api.vercel.com/v6/deployments?limit=${Math.min(Number(payload.limit) || 10, 50)}`
          : "https://api.vercel.com/v2/user";
    const res = await fetch(endpoint, { headers });
    if (!res.ok) throw new Error(`Vercel HTTP ${res.status}`);
    return await res.json();
  },
};

export const firecrawlAdapter: BridgeAdapter = {
  id: "firecrawl",
  name: "Firecrawl Web Intelligence Adapter",
  description: "Firecrawl v2 Markdown scraping and URL mapping connector",
  actions: ["scrape", "map"],

  isConfigured(env: Env): boolean {
    return hasSecretBinding(env.FIRECRAWL_API_KEY);
  },

  async execute(action: string, payload: Record<string, unknown>, env: Env): Promise<unknown> {
    const apiKey = await resolveSecret(env.FIRECRAWL_API_KEY);
    if (!apiKey) throw new Error("Missing FIRECRAWL_API_KEY");
    const url = String(payload.url || "").trim();
    if (!url.startsWith("https://")) throw new Error("Firecrawl requires a public HTTPS url");
    const endpoint = action === "map" ? "https://api.firecrawl.dev/v1/map" : "https://api.firecrawl.dev/v2/scrape";
    const body = action === "map" ? { url } : { url, formats: ["markdown"], onlyMainContent: true };
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Firecrawl HTTP ${res.status}`);
    return await res.json();
  },
};

export const railwayAdapter: BridgeAdapter = {
  id: "railway",
  name: "Railway Cloud GraphQL Adapter",
  description: "Official Railway GraphQL v2 API connector for account status, projects, and deployments",
  actions: ["status", "list_projects", "list_deployments"],

  isConfigured(env: Env): boolean {
    return hasSecretBinding(env.RAILWAY_API_TOKEN);
  },

  async execute(action: string, payload: Record<string, unknown>, env: Env): Promise<unknown> {
    const token = await resolveSecret(env.RAILWAY_API_TOKEN);
    if (!token) throw new Error("Missing RAILWAY_API_TOKEN");
    let query = "query { me { id name email } }";
    let variables: Record<string, unknown> = {};
    if (action === "list_projects") {
      query = "query($first: Int) { projects(first: $first) { edges { node { id name description updatedAt } } } }";
      variables = { first: Math.min(Number(payload.limit) || 20, 50) };
    } else if (action === "list_deployments") {
      query = "query($input: DeploymentListInput!, $first: Int) { deployments(input: $input, first: $first) { edges { node { id status staticUrl createdAt } } } }";
      const input: Record<string, string> = {};
      if (payload.projectId) input.projectId = String(payload.projectId);
      if (payload.serviceId) input.serviceId = String(payload.serviceId);
      variables = { input, first: Math.min(Number(payload.limit) || 15, 50) };
    }
    const res = await fetch("https://backboard.railway.com/graphql/v2", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || (Array.isArray((data as any)?.errors) && (data as any).errors.length)) {
      throw new Error(`Railway HTTP ${res.status}`);
    }
    return data;
  },
};

export const krakenAdapter: BridgeAdapter = {
  id: "kraken",
  name: "Kraken Exchange Adapter",
  description: "Kraken REST v0 public market data and HMAC-SHA512 private account connector",
  actions: ["system_status", "ticker", "balance"],

  isConfigured(env: Env): boolean {
    return hasSecretBinding(env.KRAKEN_API_KEY) && hasSecretBinding(env.KRAKEN_API_SECRET);
  },

  async execute(action: string, payload: Record<string, unknown>, env: Env): Promise<unknown> {
    if (action === "system_status") {
      const res = await fetch("https://api.kraken.com/0/public/SystemStatus");
      if (!res.ok) throw new Error(`Kraken HTTP ${res.status}`);
      return await res.json();
    }
    if (action === "ticker") {
      const pair = String(payload.pair || "XXBTZEUR,XETHZEUR");
      const res = await fetch(`https://api.kraken.com/0/public/Ticker?pair=${encodeURIComponent(pair)}`);
      if (!res.ok) throw new Error(`Kraken HTTP ${res.status}`);
      return await res.json();
    }
    const apiKey = await resolveSecret(env.KRAKEN_API_KEY);
    const apiSecret = await resolveSecret(env.KRAKEN_API_SECRET);
    if (!apiKey || !apiSecret) {
      throw new Error("Missing KRAKEN_API_KEY or KRAKEN_API_SECRET");
    }
    const path = "/0/private/Balance";
    const nonce = String(Date.now() * 1000);
    const postData = new URLSearchParams({ nonce }).toString();
    const signature = await signKraken(path, postData, nonce, apiSecret);
    const res = await fetch(`https://api.kraken.com${path}`, {
      method: "POST",
      headers: {
        "API-Key": apiKey,
        "API-Sign": signature,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: postData,
    });
    if (!res.ok) throw new Error(`Kraken HTTP ${res.status}`);
    return await res.json();
  },
};

export const codexAdapter: BridgeAdapter = {
  id: "codex",
  name: "OpenAI Codex MCP Adapter",
  description: "Routes Codex MCP diagnostics and tool calls through the canonical Trinity MCP endpoint",
  actions: ["status", "diagnostic_ping"],

  isConfigured(env: Env): boolean {
    return hasSecretBinding(env.TRINITY_API_KEY, env.TRINITY_SECRET);
  },

  async execute(action: string, payload: Record<string, unknown>, env: Env): Promise<unknown> {
    const token = await resolveSecret(env.TRINITY_API_KEY, env.TRINITY_SECRET);
    if (!token) throw new Error("Missing TRINITY_API_KEY / TRINITY_SECRET");
    const mcpUrl = (env.TRINITY_MCP_URL || "https://auru.space/mcp").replace(/\/+$/, "");
    const res = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: crypto.randomUUID(),
        method: "tools/call",
        params: {
          name: action === "status" ? "trinity_status" : "diagnostic_ping",
          arguments: payload,
        },
      }),
    });
    return { ok: res.ok, status: res.status, raw: (await res.text()).slice(0, 1000) };
  },
};

export const pcBridgeAdapter: BridgeAdapter = {
  id: "pc-local",
  name: "Local PC Bridge & Hardware Node Adapter",
  description: "Queries live PC Bridge status through Trinity MCP (pc_status)",
  actions: ["status"],

  isConfigured(env: Env): boolean {
    return hasSecretBinding(env.TRINITY_API_KEY, env.TRINITY_SECRET);
  },

  async execute(_action: string, _payload: Record<string, unknown>, env: Env): Promise<unknown> {
    const token = await resolveSecret(env.TRINITY_API_KEY, env.TRINITY_SECRET);
    if (!token) throw new Error("Missing TRINITY_API_KEY / TRINITY_SECRET");
    const mcpUrl = (env.TRINITY_MCP_URL || "https://auru.space/mcp").replace(/\/+$/, "");
    const res = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: crypto.randomUUID(),
        method: "tools/call",
        params: { name: "pc_status", arguments: {} },
      }),
    });
    return { ok: res.ok, status: res.status, raw: (await res.text()).slice(0, 1000) };
  },
};

export const metaModelApiAdapter: BridgeAdapter = {
  id: "meta-model-api",
  name: "Meta Model API Adapter (Muse Spark · api.meta.ai)",
  description: "Direct Meta Model API (https://api.meta.ai/v1) for Muse Spark 1.3 models, chat completions, and Responses API",
  actions: ["models", "chat", "responses"],

  isConfigured(env: Env): boolean {
    return hasSecretBinding(env.MODEL_API_KEY, env.META_MODEL_API_KEY, env.META_MODEL_SECRET);
  },

  async execute(action: string, payload: Record<string, unknown>, env: Env): Promise<unknown> {
    const apiKey = await resolveSecret(env.MODEL_API_KEY, env.META_MODEL_API_KEY, env.META_MODEL_SECRET);
    if (!apiKey) throw new Error("Missing MODEL_API_KEY / META_MODEL_API_KEY / META_MODEL_SECRET");
    const base = "https://api.meta.ai/v1";
    if (action === "models") {
      const res = await fetch(`${base}/models`, {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`Meta Model API HTTP ${res.status}`);
      return await res.json();
    }
    const model = String(payload.model || "muse-spark-1.3");
    if (action === "responses") {
      const res = await fetch(`${base}/responses`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          input: String(payload.input || payload.prompt || payload.text || ""),
          ...(payload.system ? { instructions: String(payload.system) } : {}),
        }),
      });
      if (!res.ok) throw new Error(`Meta Model API HTTP ${res.status}`);
      return await res.json();
    }
    const messages = Array.isArray(payload.messages)
      ? payload.messages
      : [{ role: "user", content: String(payload.prompt || payload.text || "") }];
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, max_tokens: Number(payload.max_tokens) || 1024 }),
    });
    if (!res.ok) throw new Error(`Meta Model API HTTP ${res.status}`);
    return await res.json();
  },
};
