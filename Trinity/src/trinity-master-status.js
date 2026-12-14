/**
 * @module TRINITY_OMNI_CORE
 * @subsystem CORE_RUNTIME
 * @author Basterix (Root Architect)
 * @license Sovereign Irrevocable Covenant
 * @description Module trinity-master-status.js (Trinity/src/trinity-master-status.js) in the TRINITY OMNI-CORE ecosystem.
 */
import {trinityMasterBindingStatus} from './trinity-master-secrets.js';

// Metadata-only control-plane inventory. Do not read secret values here.
// An env binding and an authenticated external account are different facts.
export function trinityMasterStatus(env,pcBridge=null){
  const store=trinityMasterBindingStatus(env);
  const configured=(name)=>typeof env?.[name]==='string'&&env[name].trim().length>0;
  const connectedPC=pcBridge?.connected===true;
  return {
    controller:'TRINITY_MASTER',
    status:'configuration_inventory',
    checked_at:new Date().toISOString(),
    deployment_environment:env?.TRINITY_ENV||'unknown',
    canonical_repository:env?.TRINITY_GITHUB_REPO||'uscolective-byte/Trinity-antigravity',
    cloudflare:{
      workers_ai:{configured:typeof env?.AI?.run==='function',provider_verified:false},
      database:{configured:typeof env?.DB?.prepare==='function',schema_verified:false},
      storage:{configured:typeof env?.ARTIFACTS?.get==='function',access_verified:false},
      mcp:{configured:typeof env?.MCP_SERVICE?.fetch==='function',connected:false}
    },
    credentials:{
      gemini:{binding:store.providers.gemini.binding,configured:store.providers.gemini.configured||configured('GEMINI_API_KEY'),oauth_linked:false,provider_verified:false},
      google_ai_studio:{configured:store.providers.gemini.configured||configured('GOOGLE_AI_STUDIO_API_KEY')||configured('GEMINI_API_KEY'),provider_verified:false},
      google_cloud:{project_id:env?.GOOGLE_PROJECT_ID||null,configured:configured('GOOGLE_CLIENT_SECRET')||configured('GOOGLE_CLOUD_TOKEN'),oauth_linked:false,provider_verified:false},
      copilot:{binding:store.providers.copilot.binding,configured:store.providers.copilot.configured||configured('COPILOT_API_TOKEN')||configured('copilot'),oauth_linked:false,provider_verified:false},
      chatgpt_openai_api:{configured:configured('OPENAI_API_KEY'),chatgpt_account_linked:false,provider_verified:false},
      claude_anthropic_api:{configured:configured('ANTHROPIC_API_KEY'),claude_account_linked:false,provider_verified:false},
      github:{configured:configured('TRINITY_GITHUB_TOKEN')||configured('GITHUB_TOKEN'),authenticated:false,repository_permissions_verified:false},
      codex:{github_repository_workflow:true,mcp_configured:configured('MCP_TOKEN')||configured('TRINITY_MCP_TOKEN')||configured('TRINITY_OPS_KEY'),codex_account_linked:false},
      antigravity:{github_repository_workflow:true,mcp_configured:configured('MCP_TOKEN')||configured('TRINITY_OPS_KEY'),connected:false},
      vercel:{configured:configured('VERCEL_TOKEN'),provider_verified:false},
      firecrawl:{configured:configured('FIRECRAWL_API_KEY')||configured('TRINITY_FIRECRAWL_KEY')||configured('firecrawl'),provider_verified:false},
      railway:{configured:configured('RAILWAY_API_TOKEN')||configured('RAILWAY_TOKEN'),provider_verified:false},
      kraken:{configured:(configured('KRAKEN_API_KEY')&&configured('KRAKEN_API_SECRET'))||configured('KRAKEN_CREDENTIALS'),public_market_available:true,provider_verified:false},
      meta_model_api:{configured:configured('MODEL_API_KEY')||configured('META_MODEL_API_KEY')||typeof env?.META_MODEL_SECRET?.get==='function',base_url:'https://api.meta.ai/v1',team_id:env?.META_MODEL_TEAM_ID||'1701245438319479',project_id:env?.META_MODEL_PROJECT_ID||'2233981087543924',provider_verified:false}
    },
    pc:{
      status:pcBridge==null?'unknown':connectedPC?'bridge-reported-connected':'offline',
      connected:connectedPC,
      execution_verified:false
    },
    safety:{
      metadata_only:true,
      secrets_read:false,
      changes_performed:false,
      owner_authorization_required:true
    }
  };
}
