/**
 * @module TRINITY_OMNI_CORE
 * @subsystem CORE_RUNTIME
 * @author Basterix (Root Architect)
 * @license Sovereign Irrevocable Covenant
 * @description Module integration-readiness.js (Trinity/src/integration-readiness.js) in the TRINITY OMNI-CORE ecosystem.
 */
// Configuration inspection only: never a claim that a provider call succeeded.
export function integrationReadiness(_input,env={}) {
  const item=(id,requirements)=>{
    const missing=Object.entries(requirements).filter(([,present])=>!present).map(([name])=>name);
    return {id,configured:missing.length===0,status:missing.length?'needs_configuration':'configured_unverified',missing};
  };
  const secret=name=>typeof env[name]==='string'&&env[name].trim().length>0;
  return {scope:'worker-environment',live_verified:false,items:[
    item('workers-ai',{AI:!!env.AI}),
    item('cloudflare',{CF_API_TOKEN_OR_BINDINGS:secret('CF_API_TOKEN')||secret('CLOUDFLARE_API_TOKEN')||!!env.DB}),
    item('gemini', {GEMINI_API_KEY:secret('GEMINI_API_KEY')||!!env.TRINITY_MASTER_GOOGLE}),
    item('google-ai-studio',{GOOGLE_AI_STUDIO_OR_GEMINI_KEY:secret('GOOGLE_AI_STUDIO_API_KEY')||secret('GEMINI_API_KEY')||!!env.TRINITY_MASTER_GOOGLE}),
    item('google-cloud',{GOOGLE_PROJECT_ID:secret('GOOGLE_PROJECT_ID'),GOOGLE_CLIENT_SECRET:secret('GOOGLE_CLIENT_SECRET')}),
    item('openai',{OPENAI_API_KEY:secret('OPENAI_API_KEY')}),
    item('anthropic',{ANTHROPIC_API_KEY:secret('ANTHROPIC_API_KEY')||secret('ANTHROPIC_KEY')}),
    item('ollama',{OLLAMA_API_KEY_OR_SECRET:secret('OLLAMA_API_KEY')||!!env.OLLAMA_SECRET}),
    item('copilot',{COPILOT_TOKEN_OR_SECRET:secret('COPILOT_API_TOKEN')||secret('copilot')||!!env.TRINITY_MASTER_COPILOT}),
    item('copilot-studio',{COPILOT_STUDIO_SECRET:secret('COPILOT_STUDIO_SECRET')}),
    item('codex',{MCP_OR_OPS_TOKEN:secret('MCP_TOKEN')||secret('TRINITY_MCP_TOKEN')||secret('TRINITY_OPS_KEY')}),
    item('antigravity',{TRINITY_GITHUB_REPO:secret('TRINITY_GITHUB_REPO'),MCP_OR_OPS_TOKEN:secret('MCP_TOKEN')||secret('TRINITY_OPS_KEY')}),
    item('github',{GITHUB_TOKEN:secret('TRINITY_GITHUB_TOKEN')||secret('GITHUB_TOKEN')}),
    item('vercel',{VERCEL_TOKEN:secret('VERCEL_TOKEN')}),
    item('firecrawl',{FIRECRAWL_API_KEY:secret('FIRECRAWL_API_KEY')||secret('TRINITY_FIRECRAWL_KEY')||secret('firecrawl')}),
    item('railway',{RAILWAY_API_TOKEN:secret('RAILWAY_API_TOKEN')||secret('RAILWAY_TOKEN')}),
    item('kraken',{KRAKEN_CREDENTIALS:(secret('KRAKEN_API_KEY')&&secret('KRAKEN_API_SECRET'))||secret('KRAKEN_CREDENTIALS')}),
    item('meta-model-api',{MODEL_API_KEY:secret('MODEL_API_KEY')||secret('META_MODEL_API_KEY')||!!env.META_MODEL_SECRET}),
    item('power-platform',{POWER_PLATFORM_URL:secret('POWER_PLATFORM_URL'),BOT_ID:secret('BOT_ID'),POWER_PLATFORM_TOKEN:secret('POWER_PLATFORM_TOKEN')}),
    item('pc-bridge',{TRINITY_GATEWAY_KEY:secret('TRINITY_GATEWAY_KEY')})
  ],note:'Worker environment only; encrypted-vault credentials, desktop clients, heartbeat and completed tasks need separate live checks.'};
}
