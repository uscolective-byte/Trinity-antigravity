export interface SecretsStoreSecret {
  get(): Promise<string>;
}

export type SecretBinding = string | SecretsStoreSecret;

export interface Env {
  // Direct Worker secrets (preserved via keep_bindings)
  TRINITY_API_KEY?: string;
  TRINITY_MCP_URL?: string;
  TRINITY_ENV?: string;
  BRIDGE_AUTH_TOKEN?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  ANTHROPIC_API_KEY?: string;
  OPENAI_API_KEY?: string;
  GOOGLE_API_KEY?: string;
  GITHUB_TOKEN?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  VERCEL_TOKEN?: string;
  FIRECRAWL_API_KEY?: string;
  RAILWAY_API_TOKEN?: string;
  KRAKEN_API_KEY?: string;
  KRAKEN_API_SECRET?: string;
  COPILOT_API_TOKEN?: string;
  OLLAMA_API_KEY?: string;
  META_APP_ID?: string;
  META_APP_SECRET?: string;
  MODEL_API_KEY?: string;
  META_MODEL_API_KEY?: string;
  META_MODEL_TEAM_ID?: string;
  META_MODEL_PROJECT_ID?: string;

  // Centralized Cloudflare Account Secrets Store bindings (store 5ba06ba934c343fa8c0dc5454ce67038)
  OPENAI_SECRET?: SecretsStoreSecret;
  GOOGLE_SECRET?: SecretsStoreSecret;
  GOOGLE_SECRET_ALT?: SecretsStoreSecret;
  GITHUB_SECRET?: SecretsStoreSecret;
  COPILOT_SECRET?: SecretsStoreSecret;
  CLOUDFLARE_SECRET?: SecretsStoreSecret;
  OLLAMA_SECRET?: SecretsStoreSecret;
  TRINITY_SECRET?: SecretsStoreSecret;
  META_MODEL_SECRET?: SecretsStoreSecret;
}

export interface InvokeRequest {
  provider: string;
  action: string;
  payload?: Record<string, unknown>;
  notifyTelegram?: boolean;
}

export interface InvokeResponse {
  ok: boolean;
  provider: string;
  action: string;
  result?: unknown;
  error?: string;
  timestamp: string;
}

export interface ProviderMetadata {
  id: string;
  name: string;
  description: string;
  actions: string[];
  configured: boolean;
}

export interface BridgeAdapter {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly actions: string[];
  isConfigured(env: Env): boolean;
  execute(action: string, payload: Record<string, unknown>, env: Env): Promise<unknown>;
  handleWebhook?(req: Request, env: Env): Promise<Response>;
}
