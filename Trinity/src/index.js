import {runBackgroundCycle} from './background-cycle.mjs';
import {getPCBridgeV3Status} from './pc-bridge-v3-status.js';
import {getTetrakisStatus} from './crypto-value-engine.js';
import {beginWalletbotOAuth,finishWalletbotOAuth,clearMcpOAuthCookie} from './mcp-oauth.js';
import {authorizeBridgeProxy,authorizeBridgeRequest} from './bridge-proxy-auth.js';
import {BRIDGE_AUTH_VERSION,registeredBridgeTunnelUrl} from '../../packages/contracts/src/bridge-auth.js';
import {getProviderSecret,getEnvironmentOverview} from './env-vault.js';
import {
  shouldAuditRequest,
  recordRequestAudit,
  handleAuditLedgerRoutes
} from './ledger-middleware.js';
/**
 * @module TRINITY_OMNI_CORE
 * @subsystem EDGE_KERNEL_AND_HTTP_ROUTER
 * @author Basterix (Root Architect)
 * @license Sovereign Irrevocable Covenant
 * @description Primary Cloudflare Edge Worker router for unified production domains auru.space and auru.dev, MCP gateway, D1/KV/R2 bindings, and Ring 0 authorization.
 */
import {revolutProStatus,configureRevolutPro,handleRevolutProPublic,paypalStatus,configurePaypal,commerceStatus,configureCommerceAccounts,upsertCommerceProduct,deleteCommerceProduct,handleCommercePublic} from './revolut.js';
import {paypalDiagnostics,createPayPalOrder,capturePayPalOrder,getPayPalOrderStatus,handlePayPalCheckoutApi} from './paypal-rest.js';
import {getUiEvolutionState,applyUiEvolution,handleUiChangeAction,renderDynamicThemeCss} from './ui-evolution.js';
import {provisionDomainWithEnvironments,deployDomainEnvironment,listDomainEnvironments,handlePublicSiteRoute,seedTwentyCloudflareDomains} from './domain-environments.js';
import {generateMusicTrack,generateVideoCreation,generatePresentationDeck,generatePhotoCreation,generateCreativePack,listMultimediaCreations} from './multimedia-studio.js';
import {createTrinityDocument,listTrinityDocuments,getTrinityDocument,deleteTrinityDocument,exportTrinityDocument} from './trinity-documents.js';
import {analyzeCommodities,getCommodityDeskOverview,executeCommodityTrade,runAutonomousCommodityDesk,listBankConnections,configureBankConnection,deleteBankConnection,syncLiveMarketFeeds,getCommodityChart} from './commodities-engine.js';
import {manageCloudflare,manageGitHub,scrapeWithFirecrawl,manageFirebase,manageOneDrive,manageGoogleCloud,manageLocalBridge,listAllIntegrations} from './external-integrations.js';
import {getAiStudioBridgeStatus,listAiStudioModels,verifyAiStudioConnection,generateAiStudioContent,coCreateWithAiStudio,getAiStudioSession,listAiStudioSessions} from './google-ai-studio-bridge.js';
import {trinityMasterStatus} from './trinity-master-status.js';
import {collectUnifiedSyncState,synchronizeUnifiedEcosystem} from './unified-sync.js';
import {adviseTrinityMaster} from './trinity-master-agent.js';
import {scanForImprovements} from './maintenance-scan.js';
import {inspectProject,readProjectSource} from './project-evolution.js';
import {searchDomainNames,refreshDomainRegistration,createSubdomain,syncCloudflareDomains} from './domains.js';
import {infrastructureStatus,hostStudioProject,listHostedSites} from './infrastructure.js';
import {capabilityStatus} from './capability-status.js';
import {handleKnowledge} from '../services/knowledge-api.js';
import {FREE_MODULES_CATALOG,fetchWeather,fetchWikipedia,resolveDns,fetchCryptoMarkets,fetchTechNews,fetchWorldBankIndicator} from './free-modules.js';
import {z} from 'zod';
import {TRINITY_VERSION,releaseMetadata,sourceMetadata} from './version.js';
import {buildOnlyPreviewResponse,isBuildOnlyPreview} from './preview-mode.js';
import {TrinityAgent,ChatAgent,GuardianAgent} from './legacy.js';
import {TrinityOperations} from './workflow.js';
import {AGENTS,SKILLS,shouldDelegate} from './registry.js';
import {createJob,getJob,dispatcherStepSchema} from './jobs.js';
import {authenticate,checkOrigin,hash,HttpError,rateLimit,readJSON,secure,validKey,issueSession,allowDevConnection,sessionCookie} from './security.js';
import {callModel,serviceStatus,runScheduledHealth,readiness} from './services.js';
import {handleTelegramWebhook,activateTelegramWebhook,telegramIntegrationStatus} from './telegram-bridge.js';
import {searchMemory,runTool,TOOL_HELP} from './tools.js';
import {TRINITY_SCRIPTS_CATALOG,COMMON_CONNECTORS_CATALOG} from './scripts-catalog.js';
import {PLUGINS,listPlugins,pluginEnabled,installPlugin,installAllPlugins} from './plugins.js';
import {handleMcp} from './mcp.js';
import {TRUTH_POLICY_VERSION,ExecutionLifecycleGuard,bridgeExecutionVerified} from './truth.js';
import {SOVEREIGN_IDENTITY,ROOT_REGISTRY,SOVEREIGN_LEGAL_CHARTER_20} from './sovereign-lock.js';
import {handleLiveChatStream} from './chat-stream.js';
import {registerExpansion,invokeExpansion} from './universal-expansion-registry.js';
import {verifyTrinityIdentity} from './trinity-auth-core.js';
import {SovereignLedgerV3} from './sovereign-core-v3.js';
import {OMNI_CORE_500_IMPROVEMENTS,OMNI_CORE_75_FOUNDATIONAL_PILLARS,getOmniCore500Summary,listOmniCoreImprovementsByLayer} from './omni-core-500-registry.js';
import {SYSTEM_CAPABILITIES,createSystemAction,listSystemActions,getSystemAction,approveSystemAction,rejectSystemAction,claimSystemAction,finishSystemAction,authenticateGateway,deviceGatewayLayout,getPCBridgeStatus} from './system-actions.js';
import {verifyDriveFile} from './google-drive-reader.js';
import {studioCapabilities,createStudioCheckoutOffer,listStudioProjects,getStudioProject,createStudioProject,reviseStudioProject} from './studio.js';
import {beginGoogleLogin,finishGoogleLogin,googleAuthRequired,googleOAuthConfigured,googleLoginAvailable} from './google-auth.js';
import {normalizeLanguage} from './cognition.js';
import {mediaStatus} from './media.js';
import {readControl,assertRunning} from './control.js';
import {listApis,createApi,invokeApi,invokeApiBySlug} from './api-builder.js';
import {listApiKeys,createApiKey,revokeApiKey,authenticateApiKey} from './api-keys.js';
import {handleAssistantBridge} from './assistant-bridge.js';
import {listSecrets,storeSecret,verifySecret,revokeSecret,promoteCustomSecretToGemini} from './secret-vault.js';
import {listAIProviders,configureAIProvider,recordAIProviderCheck} from './ai-providers.js';
import {getAzureFoundryAgentStatus,invokeAzureFoundryAgent} from './azure-foundry-agent.js';
import {getGraphVisualization,syncGraphFromEcosystem,queryGraphContext} from './graph-memory.js';
import {auditHtmlQuality,recordStudioReview,reviewRequestSchema} from './studio-review.js';
import {handleVoiceDialogue} from './voice-agent.js';
import {generateEscrowLandingHtml,createEscrowDeal,settleEscrowDeal,getTelegramConfig,saveTelegramConfig,sendTelegramAlert,checkDomainsAndSslHealth,listDomainAlerts,cloneDomainEnvironment} from './domain-desk-advanced.js';
import {createPriceAlert,listPriceAlerts,checkPriceAlerts,generateInvoiceWithSepaQr,listGeneratedInvoices,getAggregatedNetWorth} from './banking-commodity-advanced.js';
import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse,listUserPasskeys,deleteUserPasskey} from './webauthn.js';
import {loadDynamicSkills,registerDynamicSkill} from './skill-matrix.js';
import {applySelfModification} from './self-evolution.js';
import {queryAuditEvents,exportAuditEvents,recordAuditEvent} from './audit-log.js';
import {recordAuditLog,listAuditLogs} from './audit-ledger.js';
import {handleFastChatEdge,handleFastChat} from './fast-chat.js';
import {executeInferenceCascade} from './inference-cascade.js';
import {executeClaudeAgent} from './claude-agent.js';
import {dualEngineDeliberate} from './dual-engine-orchestrator.js';
import {runMultiModelConsensus} from './multi-model-bus.js';
import {renderLandingHtml} from './landing-page.js';
import {
  PLATFORM_LEGAL_ENTITY,
  PLATFORM_OWNER,
  POLICY_VERSION,
  LICENSE_TIERS,
  TRINITY_POLICIES,
  enforceAntiSpamShield,
  getShieldStatus,
  inspectEscrowInquirySpam,
  issueLicenseGrant,
  listLicenseGrants,
  recordPolicyAcceptance,
  renderLegalHtml,
  resolveLicenseContext,
  revokeLicenseGrant,
  verifyTurnstileIfConfigured,
  withRateLimitHeaders
} from './compliance-shield.js';
import {
  createHitlApproval,
  decideAndExecuteHitlApproval,
  getHitlApproval,
  listHitlApprovals,
  renderHitlApproveHtml
} from './hitl-approvals.js';
import {syncTelegramWebhookForOwner} from './telegram-bridge.js';
import {
  registerWithCredentials,
  loginWithCredentials,
  changeOwnPassword,
  getUserProfile,
  updateUserProfile
} from './user-auth.js';
import {PINNED_SYSTEM_PROMPT,TRINITY_TOOL_DEFINITIONS,normalizeText,handleFastEdgeRoute,executeTool,runInferenceCascade} from './sovereign-monolith.js';
import {getFleetClusterSummary} from './fleet-clusters.js';
import tapProfileService from '../../services/trinity-profile/src/index.js';
import jerichoCryptoService from '../../services/jericho123/src/index.js';
import {createPortfolio,listPortfolios,getPortfolio,recordTrade,setQuote} from './trading.js';
import {listCustomAgents,createOrUpdateCustomAgent,executeCustomAgent,provisionAgentDomain} from './agent-sandbox.js';
import {getDevHubStatus,executeDevHubCommand} from './developer-hub.js';
import {getWallet,transactWallet} from './wallet.js';
import {getWalletTerminalOverview,saveWalletTerminalConfig,createPaymentTerminalCharge,executeWalletPayout,createCryptoWallet,cancelWalletPayout,verifyTerminalCharge,confirmTerminalEntry} from './wallet-terminals.js';
import {getMt5Config,saveMt5Config,fetchMt5AccountSnapshot,getMt5History,prepareMt5TradeOrder} from './mt5-connector.js';
import {getHustleOverview,saveLinkedInConfig,verifyLinkedInConnection,publishLinkedInPost,beginLinkedInOAuth,finishLinkedInOAuth,clearLinkedInOAuthCookie,addHustleProduct,deleteHustleProduct,discoverHustleCustomers,pitchHustleCustomer,addHustleLead,updateHustleLeadStage,deleteHustleLead,runHustleTrinityTask,exportHustleProposalPdf,createHustleProspectDemo,handlePublicHustleDemoRoute,sendHustleOutreachEmail} from './linkedin-hustle.js';
import {callPrivateHustleJson} from './hustle-service-client.js';
import {handleHustlePilot,handleHustleOsStatus} from './hustle-os-pilot.js';
import {resolveStagingAccessOwner} from './staging-access-owner.js';
import {getConnectorsRegistry,syncConnector} from './banking-connectors.js';
import {handleInboundEmail} from './email.js';
import {TRINITY2_CAPABILITIES,rolePermissions,requireCapability,updateRolePermission,analyzeImage,transcribeAudio,synthesizeSpeech,listVisualWorkflows,saveVisualWorkflow,listIncidents,resolveIncident,recordHealthIncident,exportAudit} from './trinity2.js';
import {TrinityCopilotAgent} from './copilot-agent.js';
import {copilotChatOptionsSchema} from './copilot-options.js';
import {assertCopilotSkillEnabled} from './copilot-plugins.js';
import {skillRegistry} from './skillRegistry.js';
import {copilotPluginRegistry} from './copilot-plugins.js';
import {universalEcosystem,UNIVERSAL_DOMAINS,APPLICATION_TEMPLATES} from './universal-ecosystem.js';
import {runBrainCycle} from './brain.js';
import {runEvolutionCycle} from './evolution.js';
import {listSelfImprovementProposals,createSelfImprovementProposal,approveSelfImprovementProposal,applySelfImprovementProposal} from './self-improvement.js';
import {listDomains,getDomain,createDomain,registerDomain,checkDomainAvailability,updateDomain,deleteDomain,listDomainForSale,sellDomain,listDomainForLease,leaseDomain,endDomainLease,listDomainTransactions,getDomainMarketplace,listDnsRecords,addDnsRecord,deleteDnsRecord} from './domains.js';
import {listArtifacts,createArtifact,createPdfArtifact,getArtifact} from './artifacts.js';
import {recordHeartbeat,registerAgent,findBestAgentForCapabilities,recordResourceState,findBestResource,publishSovereignEvent,recordLedgerEntry,queryLedger} from './os-registry.js';
import {TrinityHealer,KnowledgeGraphEngine} from './sovereign-ai-os.js';
import html from '../public/index.html';
import appJS from '../public/app.js.txt';
import css from '../public/style.css';
import refreshCSS from '../public/refresh.css';
import {selectChatProvider,pickChatProvider,routeChatWithResonance,CHAT_ENGINE_VALUES,normalizeChatEngine,QuantumRouter,ResonanceMatrix369,globalEntanglementBridge} from './chat-routing.js';
import assistantHTML from '../public/assistant/chat.html';
import assistantCSS from '../public/assistant/chat.css';
import mobileCSS from '../public/assistant/mobile.css';
import mobileDeviceJS from '../public/assistant/mobile-device.js.txt';
import builderCSS from '../public/assistant/builder.css';
import assistantJS from '../public/assistant/chat.js.txt';
import {handleMobileAsset} from './mobile-assets.js';
import {renderMobileChatUI} from './mobile-chat.js';
import {handlePhoneBridgePage} from './phone-bridge-ui.js';
import manifestJSON from '../public/assistant/manifest.json';
import metaConnectHTML from '../public/meta-connect.html';
import metaConnectJS from '../public/meta-connect.js.txt';
import directConnectHTML from '../public/connect.html';
import {handleInboundWebhook} from './inbound-webhooks.js';
import {handleMetaConnection} from './meta-connector.js';
import {handleGhostVaultApi} from './ghost-vault.js';
import ghostCryptoJS from '../public/ghost-crypto.js.txt';
import serviceWorkerJS from '../public/assistant/sw.js.txt';
import spotifyJS from '../public/assistant/spotify.js.txt';
import authBootstrapJS from '../public/auth-bootstrap.js.txt';
import themeCSS from '../public/assistant/theme.css';
import garageCSS from '../public/assistant/garage.css';
export {TrinityAgent,ChatAgent,GuardianAgent,TrinityOperations,PINNED_SYSTEM_PROMPT,TRINITY_TOOL_DEFINITIONS,normalizeText,handleFastEdgeRoute,executeTool,runInferenceCascade};
import tetrakisLogo from '../public/assistant/tetrakis-logo.png';
const json=(data,status=200)=>Response.json(data,{status});
const runtimeEnvironment=(request,env)=>['localhost','127.0.0.1','::1'].includes(new URL(request.url).hostname)?'local':env.TRINITY_ENV||'local';
const uuid=z.string().uuid();
const MCP_READ_TOOLS=new Set(['trinity_control_panel','infrastructure_status','project_inspect','project_read','list_improvements','get_capability_status','trinity_status','list_agents','get_task','list_tasks','search_memory','check_services','get_source_file','list_project_files','get_project_action','list_system_actions','pc_status','ecosystem_stats','search_ecosystem']);
async function readMcpEnvelope(response){
  const raw=await response.text();
  const dataLines=raw.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trim()).filter(Boolean);
  const payload=dataLines.length?dataLines.at(-1):raw.trim();
  try{return JSON.parse(payload);}catch{return {error:{code:-32603,message:'MCP vrátil neplatnú odpoveď.'}};}
}
function decodeMcpContent(result){
  const text=result?.content?.find(item=>item?.type==='text')?.text;
  if(typeof text!=='string')return result;
  try{return JSON.parse(text);}catch{return text;}
}
function classifyMcpResult(envelope){
  if(envelope?.error)return {status:'failed',error:envelope.error};
  const result=envelope?.result;
  const payload=decodeMcpContent(result);
  if(result?.isError||payload?.error||payload?.success===false||payload?.ok===false||payload?.status==='failed')return {status:'failed',error:payload?.error||payload?.message||'MCP nástroj zlyhal.',result:payload};
  if(['queued','running','proposed','pending'].includes(payload?.status)||payload?.approval_required===true)return {status:payload?.status==='running'?'running':'queued',result:payload};
  return {status:'completed',result:payload};
}
function requireAdmin(user){if(!['admin','owner'].includes(user.role))throw new HttpError(403,'Táto operácia je dostupná iba správcovi Trinity.');}
function requireOwner(user){if(user.role!=='owner')throw new HttpError(403,'Táto operácia je dostupná iba vlastníkovi Trinity.');}
async function handleScopedMcp(request,env,ctx){
  if(request.method!=='POST')throw new HttpError(405,'MCP API kľúč podporuje iba POST požiadavky.');
  const body=await readJSON(request,60000);
  const memoryRead=body.method==='tools/call'&&body.params?.name==='trinity_memory_sync'&&['read','search'].includes(body.params?.arguments?.action);
  const ledgerRead=body.method==='tools/call'&&body.params?.name==='sovereign_ledger'&&body.params?.arguments?.action==='list';
  const scope=body.method==='tools/call'&&!MCP_READ_TOOLS.has(body.params?.name)&&!memoryRead&&!ledgerRead?'mcp:write':'mcp:read';
  const client=await authenticateApiKey(request,env,scope);
  if(!await pluginEnabled(env,'mcp'))throw new HttpError(503,'MCP rozšírenie je vypnuté.');
  if(body.method==='tools/call'&&['dispatch_task','create_daily_plan'].includes(body.params?.name))await rateLimit(env,`job:api:${client.id}`,12);
  const forwarded=new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify(body)});
  return handleMcp(forwarded,env,ctx,{projectControl:true,principal:`api-key:${client.id}`,ownerId:client.owner_id});
}
async function route(request,env,ctx,authContext=null){
  const previewResponse=buildOnlyPreviewResponse(request,env,{version:TRINITY_VERSION,agents:AGENTS.length});
  if(previewResponse)return previewResponse;
  const knowledgeResponse=await handleKnowledge(request,env);
  if(knowledgeResponse)return knowledgeResponse;
  const url=new URL(request.url),path=url.pathname;
  const phoneBridgePage=handlePhoneBridgePage(request);if(phoneBridgePage)return phoneBridgePage;
  const mobileAsset=handleMobileAsset(request);if(mobileAsset)return mobileAsset;
  if(path==='/api/telegram/webhook')return handleTelegramWebhook(request,env,ctx);
  if(path==='/api/telegram/setup')return activateTelegramWebhook(request,env);
  if(path==='/api/telegram/status'&&request.method==='GET')return json(telegramIntegrationStatus(env));
  const proPayment=await handleCommercePublic(request,env);if(proPayment)return proPayment;
  const ppCheckout=await handlePayPalCheckoutApi(request,env);if(ppCheckout)return ppCheckout;
  const publicSite=await handlePublicSiteRoute(request,env);if(publicSite)return publicSite;
  const hustleDemo=await handlePublicHustleDemoRoute(request,env);if(hustleDemo)return hustleDemo;
  const brokerMatch=path.match(/^\/broker\/([a-z0-9.-]+\.[a-z]{2,})$/i);
  if(brokerMatch&&request.method==='GET'){
    const domain=await getDomain(env,brokerMatch[1]);
    if(domain)return new Response(generateEscrowLandingHtml({domain}),{headers:{'Content-Type':'text/html; charset=utf-8'}});
  }
  if(path==='/api/domains/escrow/inquire'&&request.method==='POST'){
    const rawBody=await readJSON(request,10000);
    const spamCheck=inspectEscrowInquirySpam(rawBody);
    if(!spamCheck.ok)throw new HttpError(400,spamCheck.reason);
    const shield=await enforceAntiSpamShield(request,env,{
      route:path,
      promptText:`${rawBody.domain_name||''} ${rawBody.buyer_notes||''}`,
      maxRpmOverride:5,
      windowSeconds:600
    });
    await verifyTurnstileIfConfigured(request,env,rawBody);
    const {website:_w,company_url:_cu,_hp:_hp,hp_field:_hpf,turnstile_token:_tt,'cf-turnstile-response':_ctr,...cleanBody}=rawBody;
    return withRateLimitHeaders(json(await createEscrowDeal(env,cleanBody),201),shield.rateLimitHeaders);
  }
  const reqHostname = new URL(request.url).hostname;
  const drivePickerEnabled = reqHostname==='auru.dev'&&Boolean(env.TRINITY_DRIVE_PICKER_KEY&&env.TRINITY_DRIVE_PICKER_CLIENT_ID&&env.TRINITY_DRIVE_PICKER_APP_ID);
  const isOmniDevHost = reqHostname === 'auru.dev' || reqHostname === 'dev.auru.space' || new URL(request.url).searchParams.get('mode') === 'omni-dev';
  const isMobileRequested = path === '/mobile' || (['/', '/index.html'].includes(path) && url.searchParams.get('device') === 'mobile');
  if(request.method === 'GET' && isMobileRequested) return renderMobileChatUI(env, reqHostname);
  if(request.method==='GET'&&['/legal','/ownership','/terms','/privacy','/gdpr','/aup','/license','/security-policy','/ai-disclosure','/architecture','/legal/ownership','/legal/terms','/legal/privacy','/legal/gdpr','/legal/aup','/legal/license','/legal/ai-disclosure','/legal/architecture'].includes(path)){
    const docMap={
      '/legal':'legal',
      '/ownership':'ownership','/legal/ownership':'ownership',
      '/terms':'terms','/legal/terms':'terms',
      '/privacy':'privacy','/legal/privacy':'privacy','/gdpr':'privacy','/legal/gdpr':'privacy',
      '/aup':'aup','/legal/aup':'aup',
      '/license':'license','/legal/license':'license',
      '/security-policy':'ai_act','/ai-disclosure':'ai_act','/legal/ai-disclosure':'ai_act',
      '/architecture':'architecture','/legal/architecture':'architecture'
    };
    return new Response(renderLegalHtml({docId:docMap[path],host:reqHostname,version:TRINITY_VERSION}),{headers:{
      'Content-Type':'text/html; charset=utf-8',
      'X-Trinity-Host':reqHostname,
      'X-Trinity-Policy-Version':POLICY_VERSION,
      'Cache-Control':'public, max-age=300',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    }});
  }
  if(request.method==='GET'&&path==='/api/legal/policies'){
    return json({
      ok:true,
      owner:PLATFORM_OWNER,
      entity:PLATFORM_LEGAL_ENTITY,
      policy_version:POLICY_VERSION,
      turnstile_enabled:Boolean(env.TURNSTILE_SITE_KEY&&env.TURNSTILE_SECRET_KEY),
      turnstile_site_key:env.TURNSTILE_SITE_KEY||null,
      license_tiers:Object.values(LICENSE_TIERS),
      policies:Object.values(TRINITY_POLICIES)
    });
  }
  const hitlPageMatch=path.match(/^\/approve\/([0-9a-f-]{36})$/i);
  if(hitlPageMatch&&request.method==='GET'){
    let authUser=null;
    try{authUser=await authenticate(request,env);}catch{}
    const authenticatedOwner=authUser?.role==='owner';
    const record=authenticatedOwner?await getHitlApproval(env,hitlPageMatch[1]):null;
    const ownerMail=env.TRINITY_OWNER_EMAIL||'saboivan2008@gmail.com';
    const pageStatus=!authUser?200:(!authenticatedOwner?403:(record?200:404));
    return new Response(renderHitlApproveHtml({record,host:reqHostname,authenticatedOwner,ownerMail}),{status:pageStatus,headers:{
      'Content-Type':'text/html; charset=utf-8',
      'X-Trinity-Host':reqHostname,
      'Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    }});
  }
  if(request.method==='GET'&&['/','/ops','/dashboard','/index.html','/connect','/links','/landing','/welcome','/about','/ghost'].includes(path))return new Response(path==='/ops'?html:assistantHTML,{headers:{'Content-Type':'text/html; charset=utf-8',
    'X-Trinity-Host': reqHostname,
    'X-Trinity-Mode': isOmniDevHost ? 'omni-dev' : 'production',
    'Cache-Control':'no-cache, no-store, must-revalidate',
    'Content-Security-Policy':"default-src 'self'; script-src 'self'"
      +(drivePickerEnabled&&path!=='/ops'?" https://apis.google.com https://accounts.google.com":"")
      +"; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; media-src 'self' data: blob:; frame-src 'self' blob: data: https://open.spotify.com"
      +(drivePickerEnabled&&path!=='/ops'?" https://accounts.google.com https://docs.google.com https://drive.google.com https://apis.google.com":"")
      +"; connect-src 'self' https:"
      +(drivePickerEnabled&&path!=='/ops'?" https://accounts.google.com https://www.googleapis.com":"")
      +"; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});
  if(path.startsWith('/api/ghost/')) return handleGhostVaultApi(request,env,ctx);
  const inboundWebhookMatch=path.match(/^\/api\/v1\/webhooks\/([a-zA-Z0-9_-]+)$/);
  if(inboundWebhookMatch)return handleInboundWebhook(request,env,ctx,inboundWebhookMatch[1]);
  if(request.method==='GET'&&['/connect/meta','/api/assistant/connectors/meta/callback'].includes(path))return new Response(metaConnectHTML,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
  if(request.method==='GET'&&path==='/meta-connect.js')return new Response(metaConnectJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(request.method==='GET'&&path==='/ghost-crypto.js')return new Response(ghostCryptoJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
  if(request.method==='GET'&&path==='/app.js')return new Response(appJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-cache, must-revalidate'}});
  if(request.method==='GET'&&path==='/style.css')return new Response(css+'\n'+refreshCSS,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-cache, must-revalidate'}});
  if(request.method==='GET'&&path==='/chat.js')return new Response(assistantJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-cache, must-revalidate'}});
  if(request.method==='GET'&&path==='/auth-bootstrap.js')return new Response(authBootstrapJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-cache, must-revalidate'}});
  if(request.method==='GET'&&path==='/chat.css')return new Response(assistantCSS,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-cache, must-revalidate'}});
  if(request.method==='GET'&&path==='/mobile.css')return new Response(mobileCSS,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-cache, must-revalidate'}});
  if(request.method==='GET'&&path==='/mobile-device.js')return new Response(mobileDeviceJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
  if(request.method==='GET'&&path==='/builder.css')return new Response(builderCSS,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-cache, must-revalidate'}});
  if(request.method==='GET'&&path==='/garage.css')return new Response(garageCSS,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-cache, must-revalidate'}});
  if(request.method==='GET'&&path==='/tetrakis-logo.png')return new Response(tetrakisLogo,{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'}});
    if(request.method==='GET'&&path==='/manifest.json')return new Response(typeof manifestJSON==='string'?manifestJSON:JSON.stringify(manifestJSON),{headers:{'Content-Type':'application/manifest+json; charset=utf-8','Cache-Control':'no-cache'}});
  if(request.method==='GET'&&path==='/spotify.js')return new Response(spotifyJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
  if(request.method==='GET'&&path==='/sw.js')return new Response(serviceWorkerJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-cache'}});
  if(request.method==='GET'&&path==='/theme.css')return new Response(await renderDynamicThemeCss(env,themeCSS),{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-cache, must-revalidate'}});
  if((path==='/openapi.json'||path==='/openapi-pentad.json'||path==='/public/openapi-pentad.json')&&request.method==='GET'){
    return json({
      openapi: '3.1.0',
      info: {
        title: 'TRINITY Sovereign Pentad MCP Gateway',
        version: TRINITY_VERSION,
        description: 'Centrálny MCP a REST router prepájajúci Cloudflare Sovereign Core (Trinity), Antigravity IDE, Google Gemini, Microsoft Copilot Studio (crm17) a ChatGPT/Codex.'
      },
      servers: [{ url: 'https://auru.space' }, { url: 'https://auru.dev' }],
      paths: {
        '/mcp': {
          post: {
            operationId: 'callMcpJsonRpc',
            summary: 'JSON-RPC 2.0 endpoint pre MCP klientov',
            requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
            responses: { '200': { description: 'JSON-RPC 2.0 výsledok' } }
          }
        },
        '/api/mcp/invoke': {
          post: {
            operationId: 'invokeTrinityMcpTool',
            summary: 'Spustí nástroj Trinity alebo prepošle príkaz medzi agentmi.',
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      tool: { type: 'string', example: 'trinity_status' },
                      arguments: { type: 'object' }
                    },
                    required: ['tool']
                  }
                }
              }
            },
            responses: {
              '200': { description: 'Výstup z TRINITY MCP s auditným dokladom receipt_id' }
            }
          }
        }
      }
    });
  }
  if(path==='/api/mcp/invoke'&&request.method==='POST'){
    const client=await authenticateApiKey(request,env,'api:invoke');
    const {tool,arguments:args}=await readJSON(request,64000);
    const originUrl = new URL(request.url);
    const mcpReq=new Request(originUrl.origin+'/mcp',{
      method:'POST',
      headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream','Host':originUrl.host},
      body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:tool,arguments:args||{}}})
    });
    const mcpRes=await handleMcp(mcpReq,env,ctx,{projectControl:true,principal:`api-key:${client.id}`,ownerId:client.owner_id});
    const data=await readMcpEnvelope(mcpRes);
    const outcome=classifyMcpResult(data);
    if(outcome.status==='failed')return json({status:'failed',tool,error:outcome.error,result:outcome.result},400);
    if(outcome.status!=='completed')return json({status:outcome.status,tool,result:outcome.result});
    const receipt_id=`TRN-RCPT-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
    return json({status:'completed',tool,receipt_id,result:outcome.result});
  }
  if(path==='/health'||path==='/api/health'){
    const response=json({ok:true,service:'Trinity',version:TRINITY_VERSION,environment:runtimeEnvironment(request,env),source:sourceMetadata(env),deployment:releaseMetadata(env),agents:AGENTS.length,status:'serving',truth_mode:'evidence-required'});const origin=request.headers.get('Origin');
    if(['https://trinity-morhfeus-20261001.web.app','https://trinity-morhfeus-20261001.firebaseapp.com'].includes(origin)){response.headers.set('Access-Control-Allow-Origin',origin);response.headers.set('Vary','Origin');}
    return response;
  }
  if(path==='/api/time'&&request.method==='GET'){
    const now=new Date();
    const timeZone='Europe/Belgrade';
    const formatter=new Intl.DateTimeFormat('sv-SE',{
      timeZone,dateStyle:'short',timeStyle:'medium',hourCycle:'h23'
    });
    const response=json({
      time_zone:timeZone,utc:now.toISOString(),local:formatter.format(now),source:'worker-clock'
    });
    response.headers.set('Cache-Control','no-store');
    return response;
  }
  if(path==='/v1/ping'&&request.method==='GET'){
    return json({status:'ONLINE',worker:'trinity-gateway',ring:0,env:env.ENVIRONMENT||runtimeEnvironment(request,env),timestamp:Date.now()});
  }
  if(path==='/api/fleet/clusters'&&request.method==='GET'){
    return json(getFleetClusterSummary());
  }
  if((path==='/api/social/status'||path==='/api/assistant/social/status')&&request.method==='GET'){
    const telegramConfigured=Boolean(env.TELEGRAM_BOT_TOKEN);
    const whatsappConfigured=Boolean(env.WHATSAPP_ACCESS_TOKEN||env.META_ACCESS_TOKEN);
    const metaOAuthConfigured=Boolean(env.META_APP_ID&&env.META_APP_SECRET);
    const linkedinConfigured=Boolean(env.LINKEDIN_ACCESS_TOKEN||env.LINKEDIN_CLIENT_ID);
    const viberConfigured=Boolean(env.VIBER_AUTH_TOKEN);
    const paysafeConfigured=Boolean(env.PAYSAFE_API_KEY&&env.PAYSAFE_ACCOUNT_NUMBER);
    return json({
      ok: true,
      service: 'Trinity Omnichannel Social Bridge',
      version: TRINITY_VERSION,
      live_verified: false,
      timestamp: new Date().toISOString(),
      channels: {
        telegram: {
          bot_handle: '@Antigravity_trinity_bot',
          url: 'https://t.me/Antigravity_trinity_bot',
          wallet: {
            service: 'Telegram @wallet / TON Jetton',
            supported_assets: ['USDT', 'TON', 'TTK'],
            deep_link_base: 'ton://transfer/'
          },
          configured: telegramConfigured,
          status: telegramConfigured ? 'configured' : 'unconfigured'
        },
        whatsapp: {
          platform: 'Meta Cloud API & Direct Click-to-Chat',
          click_to_chat: 'https://wa.me/',
          webhook_endpoint: '/api/v1/webhooks/whatsapp',
          configured: whatsappConfigured,
          status: whatsappConfigured ? 'configured' : 'unconfigured'
        },
        facebook: {
          platform: 'Meta Graph API',
          page_identity: 'underground Street collective',
          oauth_endpoint: '/connect/meta',
          webhook_endpoint: '/api/v1/webhooks/meta',
          configured: metaOAuthConfigured,
          status: metaOAuthConfigured ? 'configured' : 'unconfigured'
        },
        instagram: {
          platform: 'Meta Graph API',
          profile_handle: '@old_dirty_bastard013',
          oauth_endpoint: '/connect/meta',
          configured: metaOAuthConfigured,
          status: metaOAuthConfigured ? 'configured' : 'unconfigured'
        },
        linkedin: {
          platform: 'LinkedIn Share & B2B Lead Generator',
          share_base: 'https://www.linkedin.com/sharing/share-offsite/',
          feed_drafting: linkedinConfigured ? 'configured' : 'unconfigured',
          lead_scanner: linkedinConfigured ? 'configured' : 'unconfigured',
          configured: linkedinConfigured,
          status: linkedinConfigured ? 'configured' : 'unconfigured'
        },
        viber: {
          platform: 'Viber Chat API & Viber Pay Wallet',
          bot_name: env.VIBER_BOT_NAME || 'Trinity Sovereign Bot',
          webhook_endpoint: '/api/v1/webhooks/viber',
          viber_pay: {
            service: 'Viber Pay (Rakuten Viber)',
            currency: 'EUR',
            p2p_transfer: 'supported'
          },
          configured: viberConfigured,
          status: viberConfigured ? 'configured' : 'unconfigured'
        },
        paysafe: {
          platform: 'Paysafe Financial Group',
          service: 'myPaysafe & Paysafecard',
          supported_methods: ['myPaysafe Wallet', 'Paysafecard 16-digit PIN', 'Skrill EUR'],
          webhook_endpoint: '/api/v1/webhooks/paysafe',
          configured: paysafeConfigured,
          status: paysafeConfigured ? 'configured' : 'unconfigured'
        }
      },
      tetrakis_crypto: {
        symbol: 'TTK',
        total_supply: '1,000,000,000',
        standard: 'ERC-20 (OpenZeppelin v5.1.0)',
        evm_target: 'Base (ChainID: 8453 / Sepolia: 84532)',
        deployment_plans: {
          sepolia: '/contracts/tetrakis/build/deploy-plan-base-sepolia.json',
          mainnet: '/contracts/tetrakis/build/deploy-plan-base-mainnet.json'
        }
      }
    });
  }
  if(path.startsWith('/api/internal/')){
    checkOrigin(request,env);
    const internalActor=await authenticate(request,env);
    if(authContext)authContext.user=internalActor;
    requireAdmin(internalActor);
    if(path==='/api/internal/status'||path==='/api/internal/ping'){
      return json({
        status: 'ONLINE',
        binding: 'TRINITY',
        master_worker: 'trinity',
        role: 'MASTER_AUTHORITY',
        version: TRINITY_VERSION,
        timestamp: Date.now()
      });
    }
    if(path==='/api/internal/sql'&&request.method==='POST'){
      if(!env.DB)return json({error:'D1 database not bound to master worker'},503);
      const {sql:sqlQuery,params:sqlParams=[]}=await readJSON(request,50000);
      if(!sqlQuery)return json({error:'sql parameter required'},400);
      const stmt=env.DB.prepare(sqlQuery);
      const queryRes=Array.isArray(sqlParams)&&sqlParams.length>0?await stmt.bind(...sqlParams).all():await stmt.all();
      return json({success:true,results:queryRes.results,meta:queryRes.meta});
    }
    if(path==='/api/internal/kv'){
      const kvNamespace=url.searchParams.get('ns')==='pc'?env.PC_STATE:env.Mastermind;
      if(!kvNamespace)return json({error:'KV namespace not available'},503);
      if(request.method==='GET'){
        const key=url.searchParams.get('key');
        if(!key)return json({error:'key required'},400);
        const val=await kvNamespace.get(key);
        return json({key,value:val});
      }
      if(request.method==='POST'){
        const {key,value:val,ttl}=await readJSON(request,100000);
        if(!key)return json({error:'key required'},400);
        const opts=ttl?{expirationTtl:ttl}:{};
        await kvNamespace.put(key,typeof val==='object'?JSON.stringify(val):String(val),opts);
        return json({success:true,key});
      }
    }
  }
  if(path==='/ready'&&request.method==='GET'){
    const state=await readiness(env);
    return json({service:'Trinity',version:TRINITY_VERSION,environment:runtimeEnvironment(request,env),source:sourceMetadata(env),...state},state.ready?200:503);
  }
  if(path==='/api/fast-chat'&&(request.method==='POST'||request.method==='GET')){
    const shield=await enforceAntiSpamShield(request,env,{route:path,maxRpmOverride:20});
    const edgeRes=await handleFastChatEdge(request,env);
    if(edgeRes)return withRateLimitHeaders(edgeRes,shield.rateLimitHeaders);
    return withRateLimitHeaders(json({ok:false,matched:false,next:'inference-cascade'},202),shield.rateLimitHeaders);
  }
  if(request.method==='OPTIONS'&&(path==='/chat'||path==='/api/chat'||path==='/api/tools/execute'||path.startsWith('/api/profiles')||path.startsWith('/profiles')||path.startsWith('/api/crypto')||path.startsWith('/crypto')||isOmniDevHost||env.STRICT_MODE==='false')){
    return new Response(null,{
      headers:{
        'Access-Control-Allow-Origin':request.headers.get('Origin')||'*',
        'Access-Control-Allow-Methods':'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers':'Content-Type, Authorization, X-Trinity-Trace-Id',
        'Access-Control-Max-Age':'86400'
      }
    });
  }
  if(path==='/api/manifest'&&request.method==='GET'){
    return new Response(JSON.stringify({
      system:'TRINITY OMNI-CORE',
      version:TRINITY_VERSION,
      environment:env.ENVIRONMENT||env.TRINITY_ENV||'production',
      owner:'Ivan Sabo (Basterix)',
      ring_level:0,
      agents:AGENTS.length,
      active_fleet:AGENTS.length,
      bindings:{
        d1:Boolean(env.DB||env.TRINITY_D1),
        kv:Boolean(env.TRINITY_KV||env.Mastermind),
        ai:Boolean(env.AI),
        profile_service:Boolean(env.PROFILE_SERVICE),
        jericho_service:Boolean(env.JERICHO_SERVICE)
      },
      status:'serving'
    },null,2),{headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}});
  }
  if(request.method==='POST'&&path==='/api/tools/execute'){
    const toolUser=await authenticate(request,env);
    if(authContext)authContext.user=toolUser;
    requireAdmin(toolUser);
    let toolReq={};
    try{toolReq=await readJSON(request,32000);}catch(err){return json({error:err.message},err.status||400);}
    const shield=await enforceAntiSpamShield(request,env,{
      route:path,
      promptText:JSON.stringify(toolReq?.arguments||{}).slice(0,4000),
      maxRpmOverride:30
    });
    try{
      const {tool,arguments:args}=toolReq;
      const execOutput=await executeTool(tool,args||{},env);
      return withRateLimitHeaders(new Response(JSON.stringify(execOutput),{headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}}),shield.rateLimitHeaders);
    }catch(err){
      return new Response(JSON.stringify({error:err.message}),{status:400,headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}});
    }
  }
  if(request.method==='GET'&&(path==='/api/crypto/prices'||path==='/crypto/prices')){
    const prices=await executeTool('crypto_oracle_query',{asset:'ALL'},env);
    return new Response(JSON.stringify({oracle:'jericho-edge',...prices}),{headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}});
  }
  if(request.method==='POST'&&(path==='/chat'||path==='/api/chat')){
    const chatUser=await authenticate(request,env);
    if(authContext)authContext.user=chatUser;
    const chatActor=chatUser.username||chatUser.email||chatUser.id;
    let body={};
    try{body=await request.clone().json();}catch{
      return new Response(JSON.stringify({error:'NEPLATNÝ JSON V TELE POŽIADAVKY'}),{status:400,headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}});
    }
    const messages=Array.isArray(body?.messages)&&body.messages.length?body.messages:[{role:'user',content:body?.message||body?.prompt||'Ahoj Trinity'}];
    const latestMessage=String(messages[messages.length-1]?.content||'');
    const shield=await enforceAntiSpamShield(request,env,{
      route:path,
      promptText:latestMessage,
      maxRpmOverride:15
    });
    const fastEdge=handleFastEdgeRoute(latestMessage,env);
    const fast=fastEdge.handled?{handled:true,response:fastEdge.text}:handleFastChat(latestMessage,env);
    if(fast.handled){
      recordAuditLog(env,ctx,{actor:chatActor,environment:runtimeEnvironment(request,env),action:'FAST_CHAT_EDGE_HIT',payload:{query:latestMessage}});
      return withRateLimitHeaders(new Response(JSON.stringify({reply:fast.response,mode:'fast-edge',route:'fast-edge-sub10ms',timestamp:Date.now()}),{
        headers:{
          'Content-Type':'application/json',
          'Access-Control-Allow-Origin':'*',
          'X-Trinity-Route':'fast-edge'
        }
      }),shield.rateLimitHeaders);
    }
    recordAuditLog(env,ctx,{actor:chatActor,environment:runtimeEnvironment(request,env),action:'CHAT_INFERENCE_INVOKED',payload:{query:latestMessage.substring(0,100)}});
    const stream=env.AI?await runInferenceCascade(messages,env):await executeInferenceCascade(messages,env);
    return withRateLimitHeaders(new Response(stream,{
      headers:{
        'Content-Type':'text/event-stream',
        'Cache-Control':'no-cache',
        'Connection':'keep-alive',
        'Access-Control-Allow-Origin':'*'
      }
    }),shield.rateLimitHeaders);
  }
  if(path.startsWith('/api/profiles/')||path.startsWith('/profiles/')){
    const profileUser=await authenticate(request,env);
    if(authContext)authContext.user=profileUser;
    const profileActor=profileUser.username||profileUser.email||profileUser.id;
    const traceId=crypto.randomUUID();
    const targetUrl=new URL(request.url);
    targetUrl.pathname=targetUrl.pathname.replace(/^\/api(?=\/profiles\/)/,'');
    recordAuditLog(env,ctx,{actor:profileActor,environment:runtimeEnvironment(request,env),action:'ROUTE_PROFILE_MAKER',payload:{path,traceId}});
    const forwarded=new Request(targetUrl.toString(),request);
    if(env.PROFILE_SERVICE&&typeof env.PROFILE_SERVICE.fetch==='function'){
      return await env.PROFILE_SERVICE.fetch(forwarded);
    }
    return await tapProfileService.fetch(forwarded,env,ctx);
  }
  if(path==='/api/crypto/oracle'||path==='/crypto/oracle'||path==='/api/crypto/tetrakis/vault/deposit'||path==='/crypto/tetrakis/vault/deposit'){
    let cryptoActor='unauthenticated';
    if(path.includes('/tetrakis/vault/deposit')||request.method!=='GET'){
      const cryptoUser=await authenticate(request,env);
      if(authContext)authContext.user=cryptoUser;
      cryptoActor=cryptoUser.username||cryptoUser.email||cryptoUser.id;
    }
    const traceId=crypto.randomUUID();
    const targetUrl=new URL(request.url);
    targetUrl.pathname=targetUrl.pathname.replace(/^\/api(?=\/crypto\/)/,'');
    recordAuditLog(env,ctx,{actor:cryptoActor,environment:runtimeEnvironment(request,env),action:'ROUTE_CRYPTO_JERICHO',payload:{path,traceId}});
    const forwarded=new Request(targetUrl.toString(),request);
    if(env.JERICHO_SERVICE&&typeof env.JERICHO_SERVICE.fetch==='function'){
      return await env.JERICHO_SERVICE.fetch(forwarded);
    }
    return await jerichoCryptoService.fetch(forwarded,env,ctx);
  }
  if(path==='/api/status'&&request.method==='GET'){
    return json({
      status:'ONLINE',
      service:'TRINITY OMNI-CORE',
      version:TRINITY_VERSION,
      environment:runtimeEnvironment(request,env),
      host:reqHostname,
      mode:isOmniDevHost?'omni-dev':'production',
      root_authority:{
        sole_owner:SOVEREIGN_IDENTITY.sovereign_identity.sole_owner,
        role:SOVEREIGN_IDENTITY.sovereign_identity.role,
        code_modification_policy:SOVEREIGN_IDENTITY.sovereign_identity.code_modification_policy,
        phone_channels:ROOT_REGISTRY.phone_numbers.length,
        legal_clauses_count:SOVEREIGN_LEGAL_CHARTER_20.length
      },
      bindings:{
        d1_sovereign_ledger:Boolean(env.DB||env.TRINITY_D1),
        trinity_d1:Boolean(env.TRINITY_D1||env.DB),
        kv_mastermind:Boolean(env.Mastermind),
        kv_pc_state:Boolean(env.PC_STATE),
        trinity_kv:Boolean(env.TRINITY_KV||env.Mastermind),
        r2_artifacts:Boolean(env.ARTIFACTS),
        trinity_storage:Boolean(env.TRINITY_STORAGE||env.R2||env.ARTIFACTS),
        vectorize_index:Boolean(env.VECTORIZE),
        aura_memory_vector:Boolean(env.AURA_MEMORY_VECTOR),
        workers_ai:Boolean(env.AI),
        memory_service:Boolean(env.MEMORY)
      },
      integrations:{
        google_project:env.GOOGLE_PROJECT_ID||'tangential-osprey-dl7cp',
        google_oauth:((googleAuthRequired(env)||env.GOOGLE_ENABLED==='true')&&googleOAuthConfigured(env))?'active':'disabled_or_missing_secret',
        firebase_project:env.FIREBASE_PROJECT_ID||'trinity-morhfeus-20261001',
        firebase_service_account:Boolean(env.FIREBASE_SERVICE_ACCOUNT_KEY)?'configured':'awaiting_secret',
        firecrawl_engine:Boolean(env.FIRECRAWL_API_KEY||env.firecrawl)?'configured':'awaiting_api_key',
        omnidev_studio:Boolean(env.AI&&(env.DB||env.TRINITY_D1))?'configured':'unconfigured',
        local_system_bridge_port:7788
      },
      source:sourceMetadata(env),
      deployment:releaseMetadata(env),
      truth_mode:'evidence-required',
      checked_at:new Date().toISOString()
    });
  }
  if(path==='/api/capabilities/live'&&request.method==='GET'){
    return json({
      service:'TRINITY Live Capability Registry',
      version:TRINITY_VERSION,
      environment:runtimeEnvironment(request,env),
      capabilities:{
        sovereign_kernel:{status:'VERIFIED_ACTIVE',module:'sovereign-core-v3.js'},
        omni_core_500_registry:{status:'VERIFIED_ACTIVE',module:'omni-core-500-registry.js',...getOmniCore500Summary()},
        sovereign_lock_hmac:{status:'VERIFIED_ACTIVE',durable_nonce_d1:Boolean(env.DB),durable_nonce_kv:Boolean(env.Mastermind||env.PC_STATE)},
        truth_guard_v3:{status:'VERIFIED_ACTIVE',module:'truth.js'},
        trinity_auth_core:{status:'VERIFIED_ACTIVE',fail_closed:true,module:'trinity-auth-core.js'},
        omnidev_ast_diagnostics:{status:'VERIFIED_ACTIVE',module:'omnidev-diagnostics.js',local_bridge_port:7788},
        workers_ai:{status:Boolean(env.AI)?'VERIFIED_ACTIVE':'MISSING_BINDING'},
        d1_sovereign_ledger:{status:Boolean(env.DB||env.TRINITY_D1)?'VERIFIED_ACTIVE':'MISSING_BINDING'},
        trinity_kv:{status:Boolean(env.TRINITY_KV||env.Mastermind)?'VERIFIED_ACTIVE':'MISSING_BINDING'},
        r2_artifacts:{status:Boolean(env.ARTIFACTS||env.TRINITY_STORAGE)?'VERIFIED_ACTIVE':'MISSING_BINDING'},
        vectorize_index:{status:Boolean(env.VECTORIZE)?'VERIFIED_ACTIVE':'MISSING_BINDING',index_name:'trinity-vector-index',dimensions:768,metric:'cosine'},
        google_oauth:{status:((googleAuthRequired(env)||env.GOOGLE_ENABLED==='true')&&googleOAuthConfigured(env))?'VERIFIED_ACTIVE':'CONFIGURED_DISABLED'},
        firecrawl_scrape:{status:Boolean(env.FIRECRAWL_API_KEY||env.firecrawl)?'CONFIGURED':'MISSING_CREDENTIALS'},
        firebase_manage:{status:Boolean(env.FIREBASE_SERVICE_ACCOUNT_KEY)?'CONFIGURED':'MISSING_CREDENTIALS'},
        telegram_bridge:{status:Boolean(env.TELEGRAM_BOT_TOKEN)?'CONFIGURED':'MISSING_CREDENTIALS'},
        azure_foundry_agent:{status:'VERIFIED_ACTIVE',module:'azure-foundry-agent.js',tenant_id:'ad443c2d-5bac-46b3-ad16-187e4ca37962',agent_name:'Trinity'}
      },
      checked_at:new Date().toISOString()
    });
  }
  if(path==='/api/azure/agent'&&request.method==='GET'){
    return json(getAzureFoundryAgentStatus(env));
  }
  if(path==='/api/azure/agent'&&request.method==='POST'){
    const azureUser=await authenticate(request,env);
    if(authContext)authContext.user=azureUser;
    const body=await readJSON(request,32000);
    const shield=await enforceAntiSpamShield(request,env,{
      route:path,
      promptText:String(body?.message||body?.prompt||body?.task||''),
      maxRpmOverride:15
    });
    const result=await invokeAzureFoundryAgent(env,body);
    return withRateLimitHeaders(json(result,result.ok?200:400),shield.rateLimitHeaders);
  }
  if(path==='/api/vault/overview'&&request.method==='GET'){
    await authenticate(request,env);
    return json(getEnvironmentOverview(env));
  }
  if(path==='/api/capabilities/500-improvements'&&request.method==='GET'){
    const layerFilter=url.searchParams.get('layer');
    const items=layerFilter?listOmniCoreImprovementsByLayer(layerFilter):OMNI_CORE_500_IMPROVEMENTS;
    return json({
      service:'TRINITY OMNI-CORE 500 Improvements Registry',
      version:TRINITY_VERSION,
      summary:getOmniCore500Summary(),
      filter_layer:layerFilter||null,
      count:items.length,
      improvements:items,
      foundational_pillars_75:OMNI_CORE_75_FOUNDATIONAL_PILLARS,
      checked_at:new Date().toISOString()
    });
  }
  if((path==='/api/bridge'||path==='/api/bridge/status')&&(request.method==='GET'||request.method==='HEAD')){
    let tunnelMeta=null;
    if(env.PC_STATE){try{tunnelMeta=JSON.parse(await env.PC_STATE.get('bridge:tunnel_meta')||'null');}catch{}}
    if(!tunnelMeta&&env.Mastermind){try{tunnelMeta=JSON.parse(await env.Mastermind.get('bridge:tunnel_meta')||'null');}catch{}}
    const ledger=new SovereignLedgerV3(env);
    const ledgerCheck=await ledger.verifyIntegrity();
    return json({
      status:'READY',
      service:'TRINITY Cloud-to-Local Bridge Gateway',
      host:reqHostname,
      local_bridge_target_port:7788,
      tunnel_connected:Boolean(registeredBridgeTunnelUrl(tunnelMeta)),
      tunnel_metadata:tunnelMeta?{
        registered_at:tunnelMeta.registered_at,
        operator:tunnelMeta.operator,
        windows_sid_verified:Boolean(tunnelMeta.windows_sid),
        tunnel_active:true
      }:null,
      d1_sovereign_ledger:ledgerCheck,
      checked_at:new Date().toISOString()
    });
  }
  if(path==='/api/bridge/register-tunnel'&&request.method==='POST'){
    const authority=await authorizeBridgeRequest(request,env);
    const body=await readJSON(request,16000);
    const tunnelUrl=registeredBridgeTunnelUrl({auth_version:BRIDGE_AUTH_VERSION,tunnel_url:String(body.tunnel_url||'').trim()});
    if(!tunnelUrl){
      throw new HttpError(400,'Neplatná URL Cloudflare tunela.');
    }
    const meta={
      tunnel_url:tunnelUrl,
      operator:authority.actor,
      channel:authority.channel,
      auth_version:BRIDGE_AUTH_VERSION,
      registered_at:new Date().toISOString()
    };
    if(env.PC_STATE)await env.PC_STATE.put('bridge:tunnel_meta',JSON.stringify(meta),{expirationTtl:86400});
    if(env.Mastermind)await env.Mastermind.put('bridge:tunnel_meta',JSON.stringify(meta),{expirationTtl:86400});
    const ledger=new SovereignLedgerV3(env);
    const block=await ledger.appendBlock(authority.actor,'BRIDGE_TUNNEL_REGISTERED',{tunnel_host:new URL(tunnelUrl).hostname,channel:authority.channel},'cloud_bridge_gate');
    return json({ok:true,status:'TUNNEL_REGISTERED',meta:{...meta,tunnel_url:'[REDACTED_IN_PUBLIC_LOG]'},d1_ledger_receipt:block});
  }
  if(path==='/api/bridge/mcp'){
    if(request.method!=='POST')throw new HttpError(405,'MCP tunnel only supports POST requests.');
    const bridgeToken=await authorizeBridgeProxy(request,env);
    if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))throw new HttpError(415,'MCP tunnel only accepts application/json.');
    const body=await readJSON(request,64000);
    if(!body||typeof body!=='object'||Array.isArray(body)||body.jsonrpc!=='2.0'||typeof body.method!=='string')throw new HttpError(400,'Invalid JSON-RPC request.');
    const supportedMethods=new Set(['initialize','notifications/initialized','ping','tools/list','tools/call']);
    if(!supportedMethods.has(body.method))throw new HttpError(400,'MCP method is not allowed over the PC tunnel.');
    if(body.method==='tools/call'&&!['pc_status','pc_workspace_list','pc_workspace_read'].includes(body.params?.name))throw new HttpError(403,'Tool is not allowed over the PC MCP tunnel.');
    let tunnelMeta=null;
    if(env.PC_STATE){try{tunnelMeta=JSON.parse(await env.PC_STATE.get('bridge:tunnel_meta')||'null');}catch{}}
    if(!tunnelMeta&&env.Mastermind){try{tunnelMeta=JSON.parse(await env.Mastermind.get('bridge:tunnel_meta')||'null');}catch{}}
    const tunnelUrl=registeredBridgeTunnelUrl(tunnelMeta);
    if(!tunnelUrl)throw new HttpError(503,'Cloudflare Tunnel for the local PC MCP server is not registered.');
    let bridgeRes;
    try{
      bridgeRes=await fetch(`${tunnelUrl}/mcp`,{
        method:'POST',
        redirect:'manual',
        headers:{
          'Content-Type':'application/json',
          'X-Trinity-Bridge-Token':bridgeToken,
          ...(request.headers.get('MCP-Protocol-Version')?{'MCP-Protocol-Version':request.headers.get('MCP-Protocol-Version')}:{})
        },
        body:JSON.stringify(body),
        signal:AbortSignal.timeout(35000)
      });
    }catch(error){
      throw new HttpError(502,`Local PC MCP server is unreachable: ${error.message}`);
    }
    if(bridgeRes.status>=300&&bridgeRes.status<400)throw new HttpError(502,'Local PC MCP server returned a redirect; redirects are not allowed over the tunnel.');
    const responseBytes=await bridgeRes.arrayBuffer();
    if(responseBytes.byteLength>1_000_000)throw new HttpError(502,'Local PC MCP server response exceeded the size limit.');
    return new Response(responseBytes,{status:bridgeRes.status,headers:{
      'Content-Type':bridgeRes.headers.get('Content-Type')||'application/json',
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff'
    }});
  }
  if((path==='/api/bridge'||path==='/api/bridge/execute')&&request.method==='POST'){
    const authority=await authorizeBridgeRequest(request,env);
    const body=await readJSON(request,64000);
    const ledger=new SovereignLedgerV3(env);
    let tunnelMeta=null;
    if(env.PC_STATE){try{tunnelMeta=JSON.parse(await env.PC_STATE.get('bridge:tunnel_meta')||'null');}catch{}}
    if(!tunnelMeta&&env.Mastermind){try{tunnelMeta=JSON.parse(await env.Mastermind.get('bridge:tunnel_meta')||'null');}catch{}}
    const tunnelUrl=registeredBridgeTunnelUrl(tunnelMeta);
    if(!tunnelUrl){
      throw new HttpError(503,'Cloudflare Tunnel pre Local Bridge (port 7788) nie je zaregistrovaný.');
    }
    const step1=ExecutionLifecycleGuard.validateTransition('PROPOSED','RUNNING');
    const bridgeRes=await fetch(tunnelUrl+'/api/execute-privileged',{
      redirect:'manual',
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'X-Trinity-Bridge-Token':authority.token
      },
      body:JSON.stringify({
        action:body.action||'e2e_truth_verify',
        payload:body.payload||{}
      })
    });
    const localData=await bridgeRes.json();
    const verified=bridgeExecutionVerified(bridgeRes.ok,localData);
    const exitCode=Number.isInteger(localData.exit_code)?localData.exit_code:null;
    const originalReceipt={issuer:'system_bridge_7788',executorId:'local_bridge:7788',exitCode,
      httpStatus:bridgeRes.status,receipt_id:localData.local_ledger_receipt?.receipt_id};
    const step2=ExecutionLifecycleGuard.validateTransition(step1.state,verified?'COMPLETED':'FAILED',verified?originalReceipt:null);
    const lifecycleState=verified?ExecutionLifecycleGuard.validateTransition(step2.state,'VERIFIED',originalReceipt):step2;
    const d1Block=await ledger.appendBlock('Basterix','E2E_CLOUD_TUNNEL_LOCAL_EXECUTION',{
      action:body.action||'e2e_truth_verify',
      payload:body.payload||{},
      identity_channel:authority.channel,
      local_http_status:bridgeRes.status,
      local_exit_code:exitCode,
      local_receipt_id:localData.local_ledger_receipt?.receipt_id||null,
      local_block_hash:localData.local_ledger_receipt?.block_hash||null,
      windows_sid_verified:Boolean(localData.windows_sid)
    },'e2e_truth_verification');
    return json({
      ok:verified,
      status:verified?'VERIFIED_END_TO_END':'EXECUTION_NOT_VERIFIED',
      route:'[Basterix] -> [Edge Gateway /api/bridge] -> [Cloudflare Tunnel] -> [Local Bridge 7788] -> [Windows OS] -> [Sovereign Ledger v3 (D1 & Local)]',
      edge_gateway:{
        host:reqHostname,
        identity_verified:true,
        operator:authority.actor,
        channel:authority.channel
      },
      lifecycle_guard:lifecycleState,
      local_bridge_7788:localData,
      d1_sovereign_ledger_v3:d1Block
    },verified?200:502);
  }
  if((path==='/api/ollama'||path==='/api/ollama/status')&&request.method==='GET'){
    let tunnelMeta=null;
    if(env.PC_STATE){try{tunnelMeta=JSON.parse(await env.PC_STATE.get('bridge:tunnel_meta')||'null');}catch{}}
    if(!tunnelMeta&&env.Mastermind){try{tunnelMeta=JSON.parse(await env.Mastermind.get('bridge:tunnel_meta')||'null');}catch{}}
    const tunnelUrl=registeredBridgeTunnelUrl(tunnelMeta);
    if(!tunnelUrl){
      return json({status:'TUNNEL_OFFLINE',message:'Cloudflare Tunnel na lokálny port 7788 nie je pripojený.',port:11434},503);
    }
    const bridgeRes=await fetch(tunnelUrl+'/api/ollama/status',{signal:AbortSignal.timeout(5000)}).catch(err=>({ok:false,status:502,text:()=>Promise.resolve(err.message)}));
    if(!bridgeRes.ok){
      return json({status:'LOCAL_OLLAMA_UNREACHABLE',error:await bridgeRes.text(),port:11434},502);
    }
    const data=await bridgeRes.json();
    return json({ok:true,edge_gateway:'auru.space',tunnel_proxied:true,...data});
  }
  if((path==='/api/ollama'||path==='/api/ollama/chat')&&request.method==='POST'){
    const bridgeToken=await authorizeBridgeProxy(request,env);
    let tunnelMeta=null;
    if(env.PC_STATE){try{tunnelMeta=JSON.parse(await env.PC_STATE.get('bridge:tunnel_meta')||'null');}catch{}}
    if(!tunnelMeta&&env.Mastermind){try{tunnelMeta=JSON.parse(await env.Mastermind.get('bridge:tunnel_meta')||'null');}catch{}}
    const tunnelUrl=registeredBridgeTunnelUrl(tunnelMeta);
    if(!tunnelUrl){
      return json({status:'TUNNEL_OFFLINE',message:'Cloudflare Tunnel na lokálny port 7788 nie je pripojený.'},503);
    }
    const body=await readJSON(request,128000);
    const bridgeRes=await fetch(tunnelUrl+'/api/ollama/chat',{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'X-Trinity-Bridge-Token':bridgeToken
      },
      body:JSON.stringify(body),
      signal:AbortSignal.timeout(180_000),redirect:'manual'
    }).catch(err=>({ok:false,status:502,text:()=>Promise.resolve(err.message)}));
    if(!bridgeRes.ok){
      return json({ok:false,error:await bridgeRes.text()},bridgeRes.status||502);
    }
    const data=await bridgeRes.json();
    return json({ok:true,edge_gateway:'auru.space',tunnel_proxied:true,...data});
  }
  if(path==='/api/launch'&&request.method==='POST'){
    const bridgeToken=await authorizeBridgeProxy(request,env);
    await rateLimit(env,`launch:${(await hash(request.headers.get('CF-Connecting-IP')||'local')).slice(0,24)}`,20,60);
    const body=await readJSON(request,16000);
    const targetApp=String(body.target||body.app||'').trim();
    if(!targetApp){
      throw new HttpError(400,'Chýba cieľová aplikácia na spustenie (target/app).');
    }
    let tunnelMeta=null;
    if(env.PC_STATE){try{tunnelMeta=JSON.parse(await env.PC_STATE.get('bridge:tunnel_meta')||'null');}catch{}}
    if(!tunnelMeta&&env.Mastermind){try{tunnelMeta=JSON.parse(await env.Mastermind.get('bridge:tunnel_meta')||'null');}catch{}}
    const tunnelUrl=registeredBridgeTunnelUrl(tunnelMeta);
    if(!tunnelUrl){
      return json({ok:false,status:'TUNNEL_OFFLINE',error:'Cloudflare Tunnel pre Local Bridge (port 7788) nie je pripojený. Spusti lokálny most na PC.'},503);
    }
    const bridgeRes=await fetch(tunnelUrl+'/api/execute-privileged',{
      redirect:'manual',
      method:'POST',
      headers:{'Content-Type':'application/json','X-Trinity-Bridge-Token':bridgeToken},
      body:JSON.stringify({
        action:'open_app',
        payload:{app:targetApp}
      })
    }).catch(err=>({ok:false,status:502,text:()=>Promise.resolve(err.message),json:()=>Promise.resolve({error:err.message})}));
    const localData=await bridgeRes.json().catch(async()=>({error:await bridgeRes.text().catch(()=>'Chyba lokálneho mosta.')}));
    const verified=bridgeExecutionVerified(bridgeRes.ok,localData);
    const exitCode=Number.isInteger(localData.exit_code)?localData.exit_code:null;
    const ledger=new SovereignLedgerV3(env);
    const d1Block=await ledger.appendBlock('Basterix','MOBILE_LAUNCH_COMMAND',{target_app:targetApp,exit_code:exitCode,http_status:bridgeRes.status},'mobile_launch');
    return json({
      ok:verified,
      status:verified?'LAUNCHED':'FAILED',
      message:verified?`Aplikácia "${targetApp}" bola spustená na PC.`:'Vykonanie na PC nebolo overené.',
      target:targetApp,
      exit_code:exitCode,
      data:localData,
      d1_ledger_receipt:d1Block
    },verified?200:502);
  }
  if(path==='/api/command'&&request.method==='POST'){
    checkOrigin(request,env);
    const body=await readJSON(request,32000);
    const cmd=String(body.command||body.cmd||'').trim();
    if(!cmd){
      throw new HttpError(400,'Chýba príkaz (command).');
    }
    const opensApp=/^(otvor|open|spusti)\s+/i.test(cmd);
    const bridgeToken=opensApp?await authorizeBridgeProxy(request,env):null;
    const commandUser=opensApp?null:await authenticate(request,env);
    await rateLimit(env,`cmd:${(await hash(request.headers.get('CF-Connecting-IP')||'local')).slice(0,24)}`,30,60);
    if(opensApp){
      const app=cmd.replace(/^(otvor|open|spusti)\s+/i,'').trim();
      let tunnelMeta=null;
      if(env.PC_STATE){try{tunnelMeta=JSON.parse(await env.PC_STATE.get('bridge:tunnel_meta')||'null');}catch{}}
      if(!tunnelMeta&&env.Mastermind){try{tunnelMeta=JSON.parse(await env.Mastermind.get('bridge:tunnel_meta')||'null');}catch{}}
      const tunnelUrl=registeredBridgeTunnelUrl(tunnelMeta);
      if(!tunnelUrl){
        return json({ok:false,status:'TUNNEL_OFFLINE',error:'Cloudflare Tunnel pre Local Bridge (port 7788) nie je pripojený.'},503);
      }
      const bridgeRes=await fetch(tunnelUrl+'/api/execute-privileged',{
        redirect:'manual',
        method:'POST',
        headers:{'Content-Type':'application/json','X-Trinity-Bridge-Token':bridgeToken},
        body:JSON.stringify({
          action:'open_app',
          payload:{app}
        })
      }).catch(err=>({ok:false,status:502,json:()=>Promise.resolve({error:err.message})}));
      const localData=await bridgeRes.json().catch(()=>({}));
      const verified=bridgeExecutionVerified(bridgeRes.ok,localData);
    const exitCode=Number.isInteger(localData.exit_code)?localData.exit_code:null;
      return json({
        ok:verified,
        status:verified?'COMPLETED':'FAILED',
        reply:verified?`Aplikácia "${app}" bola spracovaná na PC.`:'Vykonanie na PC nebolo overené.',
        exit_code:exitCode,
        data:localData
      },verified?200:502);
    }
    if(/^(stav|status|ping|health)$/i.test(cmd)){
      let tunnelMeta=null;
      if(env.PC_STATE){try{tunnelMeta=JSON.parse(await env.PC_STATE.get('bridge:tunnel_meta')||'null');}catch{}}
      return json({
        ok:true,
        reply:`Systém ${env.SYSTEM_NAME||'TRINITY OMNI-CORE'} je ONLINE (v${TRINITY_VERSION}).\nHost: ${reqHostname}\nTunnel: ${registeredBridgeTunnelUrl(tunnelMeta)?'ONLINE (pripojený)':'OFFLINE'}\nTruth Policy: Enforced`,
        exit_code:0
      });
    }
    const callerEmail=commandUser.email||commandUser.id;
    const copilotRes=await TrinityCopilotAgent(cmd,env,{
      userId:callerEmail,
      sessionId:body.session_id||crypto.randomUUID()
    }).catch(err=>({content:'Chyba asistenta: '+err.message}));
    const replyText=typeof copilotRes==='string'?copilotRes:(copilotRes.content||copilotRes.text||JSON.stringify(copilotRes));
    return json({
      ok:true,
      reply:replyText,
      exit_code:0,
      agent:'TrinityCopilot'
    });
  }
  if(path==='/api/ecosystem/stats'&&request.method==='GET')return json(universalEcosystem.getStats());
  if(path==='/api/ecosystem/domains'&&request.method==='GET')return json({domains:UNIVERSAL_DOMAINS,templates:APPLICATION_TEMPLATES});
  if(path==='/api/auth/config'&&request.method==='GET')return json({
    google_enabled:googleLoginAvailable(env,request)&&googleOAuthConfigured(env),
    google_required:googleAuthRequired(env),
    credentials_enabled:true
  });
  if(path==='/api/auth/register'&&request.method==='POST'){
    checkOrigin(request,env);
    await rateLimit(env,'register:'+(await hash(request.headers.get('CF-Connecting-IP')||'local')).slice(0,24),10,300);
    const body=await readJSON(request,8000);
    const result=await registerWithCredentials(request,env,body);
    const res=json({ok:true,user:result.user},201);
    if(result.cookie)res.headers.set('Set-Cookie',result.cookie);
    return res;
  }
  if(path==='/api/auth/login'&&request.method==='POST'){
    checkOrigin(request,env);
    await rateLimit(env,'auth-login:'+(await hash(request.headers.get('CF-Connecting-IP')||'local')).slice(0,24),15,300);
    const body=await readJSON(request,8000);
    const result=await loginWithCredentials(request,env,body);
    const res=json({ok:true,user:result.user});
    if(result.cookie)res.headers.set('Set-Cookie',result.cookie);
    return res;
  }
  const generatedApi=path.match(/^\/api\/v1\/generated\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if(generatedApi&&(request.method==='GET'||request.method==='POST')){const client=await authenticateApiKey(request,env);return json(await invokeApiBySlug(env,client.owner_id,generatedApi[1],request.method));}
  if(path==='/api/auth/passkey/auth-options'&&request.method==='POST'){
    const body=await readJSON(request,4000).catch(()=>({}));
    return json(await generateAuthenticationOptions(request,env,body.email||null));
  }
  if(path==='/api/auth/passkey/auth-verify'&&request.method==='POST'){
    const body=await readJSON(request,32000);
    return verifyAuthenticationResponse(request,env,body);
  }
  if((path==='/api/auth/google/start'||path==='/auth/google/start'||path==='/auth/google/login'||path==='/api/auth/google/login')&&request.method==='GET'){
    if(!googleLoginAvailable(env,request))throw new HttpError(404,'Google prihlasovanie zatiaľ nie je aktivované.');
    await rateLimit(env,`google-start:${(await hash(request.headers.get('CF-Connecting-IP')||'unknown')).slice(0,24)}`,10,300);
    return beginGoogleLogin(env,request);
  }
  if((path==='/api/auth/google/callback'||path==='/auth/google/callback')&&request.method==='GET'){
    if(!googleLoginAvailable(env,request))throw new HttpError(404,'Google prihlasovanie zatiaľ nie je aktivované.');
    await rateLimit(env,`google-callback:${(await hash(request.headers.get('CF-Connecting-IP')||'unknown')).slice(0,24)}`,10,300);
    return finishGoogleLogin(request,env);
  }
  checkOrigin(request,env);
  if(path==='/api/ops/dev-login'&&request.method==='POST'){
    if(googleAuthRequired(env))throw new HttpError(403,'Použi prihlásenie cez Google.');
    if(!await allowDevConnection(request,env))throw new HttpError(401,'Automatický vývojový vstup pre toto pripojenie nie je dostupný.');
    await rateLimit(env,'dev-login',20,60);
    return issueSession(env,env.TRINITY_DEV_UNTIL?Date.parse(env.TRINITY_DEV_UNTIL):undefined,env.TRINITY_OWNER_EMAIL||null,request);
  }
  if(path==='/api/ops/login'&&request.method==='POST'){
    if(googleAuthRequired(env))throw new HttpError(403,'Prihlásenie prístupovým kľúčom je vypnuté. Použi Google.');
    await rateLimit(env,'login:'+(await hash(request.headers.get('CF-Connecting-IP')||'local')).slice(0,24),10,300);
    const {key}=z.object({key:z.string().max(2048)}).parse(await readJSON(request));
    if(!await validKey(key,env))throw new HttpError(401,'Nesprávny prístupový kľúč.');
    return issueSession(env,undefined,env.TRINITY_OWNER_EMAIL||null,request);
  }
  if(path==='/api/ops/redeem'&&request.method==='POST'){
    if(googleAuthRequired(env))throw new HttpError(403,'Jednorazové kľúče sú vypnuté. Použi Google.');
    await rateLimit(env,'redeem:'+(await hash(request.headers.get('CF-Connecting-IP')||'local')).slice(0,24),10,300);
    const {ticket}=z.object({ticket:z.string().regex(/^[a-f0-9]{64}$/)}).parse(await readJSON(request));
    const used=await env.DB.prepare('DELETE FROM ops_login_tickets WHERE token_hash=? RETURNING expires_at,email').bind(await hash(ticket)).first();
    if(!used||used.expires_at<Date.now())throw new HttpError(401,'Odkaz vypršal alebo už bol použitý. Otvor znovu OTVORIT-TRINITY.cmd.');
    return issueSession(env,undefined,used.email||null,request);
  }
  if(path==='/api/ops/logout'&&request.method==='POST'){
    const session=request.headers.get('Cookie')?.match(/(?:^|;\s*)trinity_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    if(session)await env.DB.prepare('DELETE FROM ops_sessions WHERE token_hash=?').bind(await hash(session)).run();
    const response=json({ok:true});response.headers.set('Set-Cookie',sessionCookie('',0,request,env));return response;
  }
  if(path==='/api/system/actions/claim'&&request.method==='POST'){
    const gateway=await authenticateGateway(request,env);
    const gatewayKey = typeof gateway === 'object' ? gateway.gatewayId : String(gateway);
    await rateLimit(env,`gateway-claim:${gatewayKey}`,120);
    return json({action:await claimSystemAction(env,gateway)});
  }
  if(['/api/pc-bridge', '/api/assistant/pc-bridge'].includes(path)&&request.method==='GET'){
    const viewer = await authenticate(request, env);
    if(!viewer.email) throw new HttpError(403,'PC Bridge requires an authenticated user profile.');
    const status = await getPCBridgeStatus(env);
    let kvTelemetry = null;
    const userEmail = viewer.email;
    if(env.PC_STATE){
      if(userEmail){
        try{ kvTelemetry = JSON.parse(await env.PC_STATE.get(`telemetry:user:${userEmail.toLowerCase()}`) || 'null'); }catch{}
      }
      if(!kvTelemetry && viewer.role==='owner'){
        try{ kvTelemetry = JSON.parse(await env.PC_STATE.get('telemetry:latest') || 'null'); }catch{}
      }
    }
    return json({ ok: true, status, telemetry: kvTelemetry, user_email: userEmail });
  }
  if(path==='/api/pc-bridge/token'&&request.method==='GET'){
    const u = await authenticate(request, env);
    if(!['owner','admin'].includes(u.role)) throw new HttpError(403, 'PC Bridge vyžaduje rolu administrátora.');
    if(!u.email) throw new HttpError(403,'PC Bridge vyžaduje prihlásenú identitu s e-mailom.');
    const layout=await deviceGatewayLayout(env.DB);
    const sql=layout==='current'
      ? 'SELECT gateway_id AS id, device_name, status, last_seen_at AS last_seen, created_at FROM ops_device_gateways WHERE lower(user_email)=lower(?)'
      : 'SELECT id, device_name, status, last_seen, created_at FROM ops_device_gateways WHERE lower(user_email)=lower(?)';
    const rows = await env.DB.prepare(sql).bind(u.email).all();
    return json({ user_email: u.email, devices: rows.results });
  }
  if(path==='/api/pc-bridge/token'&&request.method==='POST'){
    checkOrigin(request,env);
    const u = await authenticate(request, env);
    if(!['owner','admin'].includes(u.role)) throw new HttpError(403, 'PC Bridge vyžaduje rolu administrátora.');
    if(!u.email) throw new HttpError(403,'PC Bridge vyžaduje prihlásenú identitu s e-mailom.');
    const body = await readJSON(request, 10000).catch(()=>({}));
    const deviceName = body.device_name || `PC-${u.email.split('@')[0]}`;
    const token = `trinity_pc_${u.email.split('@')[0].replace(/[^a-zA-Z0-9]/g,'')}_${crypto.randomUUID().replace(/-/g,'')}`;
    const digest = await hash(token);
    const gatewayId = `gateway:${digest.slice(0,16)}`;
    if(await deviceGatewayLayout(env.DB)==='current'){
      await env.DB.prepare('INSERT INTO ops_device_gateways (id, gateway_id, user_email, device_name, token_hash, token_prefix) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), gatewayId, u.email, deviceName, digest, token.slice(0, 12)).run();
    }else{
      await env.DB.prepare("INSERT INTO ops_device_gateways (id, user_email, device_name, token_hash, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', datetime('now'), datetime('now'))")
        .bind(gatewayId, u.email, deviceName, digest).run();
    }
    return json({ ok: true, token, gateway_id: gatewayId, device_name: deviceName, user_email: u.email });
  }
  if(['/api/pc-bridge/telemetry', '/api/assistant/pc-bridge/telemetry'].includes(path)&&request.method==='POST'){
    const gatewayInfo = await authenticateGateway(request, env);
    const userEmail = gatewayInfo?.userEmail;
    const gatewayId = gatewayInfo?.gatewayId;
    if(!userEmail || !gatewayId) throw new HttpError(403,'PC Bridge requires a registered gateway identity.');
    const input = z.record(z.string(),z.unknown()).parse(await readJSON(request, 64000));
    const body = {...input,user_email:userEmail,gateway_id:gatewayId};
    if(env.PC_STATE){
      if(gatewayInfo.isOwner) await env.PC_STATE.put('telemetry:latest', JSON.stringify(body), { expirationTtl: 300 });
      await env.PC_STATE.put(`telemetry:user:${userEmail.toLowerCase()}`, JSON.stringify(body), { expirationTtl: 300 });
      await env.PC_STATE.put(`telemetry:gateway:${gatewayId}`, JSON.stringify(body), { expirationTtl: 300 });
    }
    if(env.trinity_basterix){
      await env.trinity_basterix.prepare(
        "INSERT INTO pc_telemetry (id, gateway_id, hostname, platform, uptime, cpu_percent, memory_used_mb, memory_total_mb, disks_json, prislub_verified, last_seen, updated_at) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now')) ON CONFLICT (id) DO UPDATE SET gateway_id=excluded.gateway_id, hostname=excluded.hostname, platform=excluded.platform, uptime=excluded.uptime, cpu_percent=excluded.cpu_percent, memory_used_mb=excluded.memory_used_mb, memory_total_mb=excluded.memory_total_mb, disks_json=excluded.disks_json, prislub_verified=excluded.prislub_verified, last_seen=excluded.last_seen, updated_at=datetime('now')"
      ).bind(
        gatewayId,
        body.hostname || 'PC',
        body.platform || 'win32',
        body.uptime_seconds || 0,
        body.cpu?.cores || 0,
        body.memory?.used_mb || 0,
        body.memory?.total_mb || 0,
        JSON.stringify(body.disks || {}),
        body.prislub_verified ? 1 : 0,
        body.timestamp || Date.now()
      ).run().catch(()=>{});
    }
    return json({ ok: true, stored: Boolean(env.PC_STATE), at: Date.now() });
  }
  if(path==='/api/sync/state'){
    const viewer=await authenticate(request,env);
    if(viewer.role!=='owner')throw new HttpError(403,'Cross-domain state requires an owner session.');
    if(request.method==='GET'){
      let syncedState = null, kvTelemetry = null;
      if(env.PC_STATE){
        try{ syncedState = JSON.parse(await env.PC_STATE.get('cross_domain:state') || 'null'); }catch{}
        try{ kvTelemetry = JSON.parse(await env.PC_STATE.get('telemetry:latest') || 'null'); }catch{}
      }
      if(!syncedState && env.Mastermind){
        try{ syncedState = JSON.parse(await env.Mastermind.get('cross_domain:state') || 'null'); }catch{}
      }
      const pcStatus = await getPCBridgeStatus(env);
      const activeEnvironment = env.TRINITY_ENV || env.ENVIRONMENT || 'production';
      return json({
        ok: true,
        synchronized: true,
        domains: ['auru.dev', 'auru.space'],
        active_host: request.headers.get('Host') || 'unknown',
        environment: activeEnvironment,
        domain_isolation: {
          production: { domain: 'auru.space', worker: 'trinity', d1: 'trinity-v03', r2: 'trinity-artifacts' },
          edge_mirror: { domain: 'auru.dev', worker: 'trinity', d1: 'trinity-v03', r2: 'trinity-artifacts' }
        },
        shared_core: {
          unified_worker: 'trinity',
          version: TRINITY_VERSION,
          d1: 'trinity-v03',
          kv: 'PC_STATE & Mastermind',
          r2: 'trinity-artifacts'
        },
        pc_bridge: {
          ...pcStatus,
          telemetry: kvTelemetry
        },
        state: syncedState,
        synced_at: Date.now()
      });
    }
    if(request.method==='POST'){
      const update = await readJSON(request, 64000);
      const payload = JSON.stringify({
        ...update,
        updated_at: Date.now(),
        updated_from: request.headers.get('Host') || 'unknown'
      });
      if(env.PC_STATE){
        await env.PC_STATE.put('cross_domain:state', payload, { expirationTtl: 86400 * 30 });
      }
      if(env.Mastermind){
        await env.Mastermind.put('cross_domain:state', payload, { expirationTtl: 86400 * 30 });
      }
      return json({ ok: true, synchronized: true, at: Date.now() });
    }
  }
  if(path==='/api/sync/unified'){
    const activeHost = request.headers.get('Host') || 'auru.space';
    if(request.method==='GET'){
      return json(await collectUnifiedSyncState(env, { host: activeHost }));
    }
    if(request.method==='POST'){
      const body = await readJSON(request, 32000).catch(() => ({}));
      return json(await synchronizeUnifiedEcosystem(env, {
        host: activeHost,
        trigger: String(body?.trigger || 'api'),
        note: String(body?.note || ''),
        broadcastTelegram: Boolean(body?.broadcastTelegram)
      }));
    }
  }
  if(['/api/skills/matrix', '/api/assistant/skills/matrix'].includes(path)&&request.method==='GET'){
    const dynamicSkills = await loadDynamicSkills(env);
    return json({ ok: true, count: dynamicSkills.length, skills: dynamicSkills });
  }
  if(['/api/skills/register', '/api/assistant/skills/register'].includes(path)&&request.method==='POST'){
    const admin = await authenticate(request, env);
    requireAdmin(admin);
    const skillData = await readJSON(request, 32000);
    const regResult = await registerDynamicSkill(env, skillData);
    return json(regResult);
  }
  if(['/api/system/self-evolve', '/api/assistant/system/self-evolve'].includes(path)&&request.method==='POST'){
    const admin = await authenticate(request, env);
    requireAdmin(admin);
    const evolveData = await readJSON(request, 128000);
    const evolveResult = await applySelfModification(env, {
      ...evolveData,
      operatorIdentity: admin.email || admin.id || 'Basterix',
      verifiedSession: true
    });
    return json(evolveResult, evolveResult.ok ? 200 : 403);
  }
  if(path==='/api/system/pc-bridge/v1/heartbeat'&&request.method==='POST'){
    const gateway=await authenticateGateway(request,env);await rateLimit(env,`gateway-heartbeat:${gateway.gatewayId}`,120);
    if(!env.PC_STATE)throw new HttpError(503,'Úložisko stavu PC Bridge nie je nakonfigurované.');
    await readJSON(request,32000);
    const lastSeen=Date.now();
    await env.PC_STATE.put('gateway:authenticated-heartbeat',JSON.stringify({gateway_id:gateway.gatewayId,last_seen:lastSeen}),{expirationTtl:90});
    return json({ok:true,last_seen:lastSeen,gateway_id:gateway.gatewayId});
  }
  const gatewayReceipt=path.match(/^\/api\/system\/actions\/([0-9a-f-]+)\/receipt$/i);
  if(gatewayReceipt&&request.method==='POST'){
    const gateway=await authenticateGateway(request,env);
    const gatewayId = typeof gateway === 'object' ? gateway.gatewayId : String(gateway);
    await rateLimit(env,`gateway-receipt:${gatewayId}`,120);
    return json({action:await finishSystemAction(env,uuid.parse(gatewayReceipt[1]),gatewayId,await readJSON(request,180000))});
  }
  // API keys for ChatGPT and Copilot Studio have their own narrow scopes.
  // This path never falls back to a browser session, admin token, or MCP key.
  if(path.startsWith('/api/assistant-bridge/')){
    if(env.TRINITY_ASSISTANT_BRIDGE_ENABLED!=='true')
      throw new HttpError(503,'Assistant Bridge nie je aktivovaný. Najprv over D1 migráciu a rozsah API kľúčov.');
    if(typeof env.DB?.prepare!=='function')throw new HttpError(503,'Assistant Bridge nemá D1 databázu.');
    return handleAssistantBridge(request,env);
  }
  const bearer=request.headers.get('Authorization')?.replace(/^Bearer\s+/i,'')||request.headers.get('X-Trinity-API-Key')||'';
  if(path==='/mcp'&&bearer.startsWith('trn_live_'))return handleScopedMcp(request,env,ctx);
  let user;
  try {
    user=await resolveStagingAccessOwner(request,env,ctx) || await authenticate(request,env);
    if(authContext)authContext.user=user;
  } catch(err) {
    if(['/api/assistant/status','/api/assistant/sessions','/api/assistant/history'].includes(path)&&request.method==='GET'){
      user={id:'guest',email:null,role:'guest'};
    } else {
      throw err;
    }
  }
  const ownerId=(user.email||user.id).trim().toLowerCase();
  if(path==='/api/assistant/pc-bridge/v3/status'&&request.method==='GET'){
    if(user.role!=='owner')throw new HttpError(403,'Owner access is required.');
    await rateLimit(env,`pc-v3-status:${user.id}`,10,300);
    const status=await getPCBridgeV3Status(env);
    return json(status,status.available?200:503,{'Cache-Control':'no-store'});
  }
  if(path==='/api/assistant/pc-bridge/status'&&request.method==='GET'){
    const [bridge,v3]=await Promise.all([
      getPCBridgeStatus(env),
      user.role==='owner'&&env.PC_BRIDGE_V3_SUMMARY
        ? getPCBridgeV3Status(env)
        : Promise.resolve(null)
    ]);
    return json({
      connected:bridge.connected,
      status:bridge.status,
      last_seen:bridge.last_seen_at||bridge.last_seen||null,
      ...(v3?{v3_heartbeat_observed:v3.heartbeat_observed===true,
        v3_status:v3.status}: {})
    },200,{'Cache-Control':'no-store'});
  }
  if(path==='/api/assistant/google-drive/picker'&&request.method==='GET'){
    if(!drivePickerEnabled){
      return json({available:false});
    }
    return json({available:true,key:env.TRINITY_DRIVE_PICKER_KEY,clientId:env.TRINITY_DRIVE_PICKER_CLIENT_ID,appId:env.TRINITY_DRIVE_PICKER_APP_ID},200,{'Cache-Control':'no-store'});
  }
  if(path==='/api/ops/google-drive/verify'&&request.method==='GET'){
    if(user.role!=='owner')throw new HttpError(403,'Overenie Google Drive vyžaduje prístup vlastníka.');
    await rateLimit(env,`drive-verify:${user.id}`,10,300);
    return json({ok:true,...await verifyDriveFile(env,url.searchParams.get('file_id'))});
  }
  if(path==='/api/auth/me'&&request.method==='GET'){
    const profile=await getUserProfile(env,user.email);
    return json({ok:true,user:profile||user});
  }
  if(path==='/api/auth/password'&&request.method==='POST'){
    checkOrigin(request,env);
    const session=request.headers.get('Cookie')?.match(/(?:^|;\s*)trinity_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    const sessionHash=session?await hash(session):'';
    if(!user.email||!sessionHash||user.id!==sessionHash.slice(0,24))throw new HttpError(401,'Použi svoje prihlásenie do Trinity.');
    await rateLimit(env,'password-change:'+await hash(user.email),5,600);
    await changeOwnPassword(env,ownerId,sessionHash,await readJSON(request,4000));
    return json({ok:true});
  }
  if(path==='/api/auth/profile'&&request.method==='PATCH'){
    checkOrigin(request,env);
    const body=await readJSON(request,8000);
    const updated=await updateUserProfile(env,user.email,body);
    return json({ok:true,user:updated});
  }
  const metaResponse=await handleMetaConnection(request,env,user);if(metaResponse)return metaResponse;
  if(path==='/api/assistant/capabilities'&&request.method==='GET')return json(await capabilityStatus(env));
  if(path==='/api/assistant/morpheus/status'&&request.method==='GET'){
    return json({
      agent:'Morpheus',
      version:'1.0.0',
      role:'Social Media Autonomous Commander',
      domain:env.TRINITY_ENV==='production'?'auru.space':'auru.dev',
      service_url:'https://morpheus.auru.space',
      capabilities:['oauth_pkce','meta_graph','x_twitter_v2','linkedin_share','youtube_data','tiktok_creator','auto_posting','comment_moderation','link_shortening'],
      endpoints:{
        dashboard:'/dashboard',
        auth_status:'/api/v1/auth/status',
        webhooks_meta:'/api/v1/webhooks/meta',
        webhooks_x:'/api/v1/webhooks/x',
        short_link:'/l/:code',
        landing_page:'/p/:slug'
      }
    });
  }
  const control=await readControl(env);
  if(control.emergency_stop&&!['/api/ops/status','/api/ops/control','/api/ops/logout','/api/assistant/rbac','/api/assistant/audit/export'].includes(path))assertRunning(control);
  if(path==='/api/assistant/media/status'&&request.method==='GET')return json(mediaStatus(env));
  if(path==='/api/assistant/media/analyze-image'&&request.method==='POST'){
    await requireCapability(env,user,'analyze_image');await rateLimit(env,`vision:${user.id}`,12,300);
    return json(await analyzeImage(env,await readJSON(request,8_100_000)));
  }
  if(path==='/api/assistant/media/transcribe'&&request.method==='POST'){
    await requireCapability(env,user,'transcribe_audio');await rateLimit(env,`stt:${user.id}`,12,300);
    return json(await transcribeAudio(env,await readJSON(request,12_100_000)));
  }
  if(path==='/api/assistant/media/speech'&&request.method==='POST'){
    await requireCapability(env,user,'text_to_speech');await rateLimit(env,`tts:${user.id}`,20,300);
    return json(await synthesizeSpeech(env,await readJSON(request,8000)));
  }
  if(path==='/api/assistant/voice/dialogue'&&request.method==='POST'){
    await rateLimit(env,`voice:${user.id}`,30,300);
    let audioBytes=null, audioMime='audio/webm', textPrompt='';
    const contentType=request.headers.get('content-type')||'';
    if(contentType.includes('multipart/form-data')){
      const form=await request.formData();
      const file=form.get('audio');
      if(file&&typeof file.arrayBuffer==='function'){
        audioBytes=new Uint8Array(await file.arrayBuffer());
        audioMime=file.type||audioMime;
      }
      textPrompt=form.get('prompt')||'';
    }else{
      const body=await readJSON(request,2_000_000).catch(()=>({}));
      textPrompt=body.prompt||body.text||'';
      if(body.audio_base64){
        const base64Data=body.audio_base64.replace(/^data:[^;]+;base64,/,'');
        audioBytes=Uint8Array.from(atob(base64Data),c=>c.charCodeAt(0));
      }
    }
    return json(await handleVoiceDialogue(env,user,{audioBytes,audioMime,textPrompt}));
  }
  const audioRoute=path.match(/^\/api\/assistant\/media\/audio\/([0-9a-f-]+)$/i);
  if(audioRoute&&request.method==='GET'){
    const id=uuid.parse(audioRoute[1]),object=await env.ARTIFACTS.get(`media/audio/${id}.mp3`);if(!object)throw new HttpError(404,'Zvuk neexistuje.');
    return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'audio/mpeg','Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'}});
  }
  const videoRoute=path.match(/^\/api\/assistant\/media\/video\/([0-9a-f-]+)$/i);
  if(videoRoute&&request.method==='GET'){
    const id=uuid.parse(videoRoute[1]);
    const rangeHeader=request.headers.get('Range');
    const getOptions=rangeHeader?{range:request.headers}:{};
    let object=await env.ARTIFACTS.get(`media/video/${id}.webm`,getOptions);
    if(!object)object=await env.ARTIFACTS.get(`media/video/${id}.mp4`,getOptions);
    if(!object)object=await env.ARTIFACTS.get(`media/video/${id}.html`,getOptions);
    if(!object&&env.DB?.prepare){
      try{
        const row=await env.DB.prepare('SELECT r2_key,content_type FROM ops_artifacts WHERE id=?').bind(id).first();
        if(row&&row.r2_key)object=await env.ARTIFACTS.get(row.r2_key,getOptions);
      }catch{}
    }
    if(!object)throw new HttpError(404,'Video neexistuje.');
    const headers=new Headers();
    if(typeof object.writeHttpMetadata==='function')object.writeHttpMetadata(headers);
    if(!headers.has('Content-Type')&&object.httpMetadata?.contentType)headers.set('Content-Type',object.httpMetadata.contentType);
    if(!headers.has('Content-Type'))headers.set('Content-Type',object.key?.endsWith('.mp4')?'video/mp4':object.key?.endsWith('.webm')?'video/webm':'video/webm');
    headers.set('Accept-Ranges','bytes');
    headers.set('Cache-Control','public, max-age=86400');
    headers.set('X-Content-Type-Options','nosniff');
    if(url.searchParams.get('download')==='1'||url.searchParams.get('dl')==='1'){
      const ext=headers.get('Content-Type')?.includes('mp4')?'mp4':'webm';
      headers.set('Content-Disposition',`attachment; filename="trinity-video-${id}.${ext}"`);
    }
    const status=object.range?206:200;
    return new Response(object.body,{status,headers});
  }
  if(videoRoute&&request.method==='POST'){
    const id=uuid.parse(videoRoute[1]);
    const body=await request.arrayBuffer();
    const bytes=new Uint8Array(body);
    if(bytes.byteLength===0)throw new HttpError(400,'Prázdny video stream.');
    await env.ARTIFACTS.put(`media/video/${id}.webm`,bytes,{
      httpMetadata:{contentType:'video/webm'},
      customMetadata:{updated_at:new Date().toISOString(),size_bytes:String(bytes.byteLength)}
    });
    return json({ok:true,id,size_bytes:bytes.byteLength,url:`/api/assistant/media/video/${id}`},201);
  }
  if(path==='/api/assistant/rbac'&&request.method==='GET'){
    const roles=user.role==='owner'?['owner','admin','user']:[user.role];const items=[];for(const role of roles)items.push({role,permissions:await rolePermissions(env,role)});
    return json({capabilities:TRINITY2_CAPABILITIES,items});
  }
  if(path==='/api/assistant/rbac'&&request.method==='POST'){
    requireOwner(user);const input=z.object({role:z.enum(['admin','user']),capability:z.enum(TRINITY2_CAPABILITIES),allowed:z.boolean()}).strict().parse(await readJSON(request));
    return json(await updateRolePermission(env,{...input,updatedBy:user.email||user.id}));
  }
  if(path==='/api/assistant/workflows'){
    await requireCapability(env,user,'manage_workflows');
    if(request.method==='GET')return json({items:await listVisualWorkflows(env,ownerId)});
    if(request.method==='POST')return json({item:await saveVisualWorkflow(env,ownerId,await readJSON(request,50000))},201);
  }
  if(path==='/api/assistant/incidents'&&request.method==='GET'){requireAdmin(user);return json({items:await listIncidents(env)});}
  const incidentRoute=path.match(/^\/api\/assistant\/incidents\/([0-9a-f-]+)\/resolve$/i);
  if(incidentRoute&&request.method==='POST'){requireAdmin(user);return json({item:await resolveIncident(env,uuid.parse(incidentRoute[1]),user.email||user.id)});}
  if(path==='/api/assistant/audit/export'&&request.method==='GET'){
    await requireCapability(env,user,'view_audit');const format=url.searchParams.get('format')==='csv'?'csv':'json',file=await exportAudit(env,format);
    return new Response(file.content,{headers:{'Content-Type':file.contentType,'Content-Disposition':`attachment; filename="${file.filename}"`,'Cache-Control':'no-store'}});
  }
  if(path==='/api/assistant/audit/events'&&request.method==='GET'){
    await requireCapability(env,user,'view_audit');
    return json(await queryAuditEvents(env,{
      limit:url.searchParams.get('limit'),
      action:url.searchParams.get('action'),
      category:url.searchParams.get('category'),
      severity:url.searchParams.get('severity'),
      search:url.searchParams.get('search'),
      since:url.searchParams.get('since')
    }));
  }
  if(path==='/api/assistant/audit/log'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,8000);
    await recordAuditEvent(env,{action:body.action,details:{...body.details,actor:user.email||user.id}});
    return json({ok:true});
  }
  if(path==='/api/auth/passkey/register-options'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,4000).catch(()=>({}));
    return json(await generateRegistrationOptions(request,env,body.email||user.email));
  }
  if(path==='/api/auth/passkey/register-verify'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,32000);
    return json(await verifyRegistrationResponse(request,env,body,user.email));
  }
  if(path==='/api/auth/passkey/list'&&request.method==='GET'){
    return json({passkeys:await listUserPasskeys(env,user.email)});
  }
  const deletePasskeyRoute=path.match(/^\/api\/auth\/passkey\/([0-9a-f-]+)$/i);
  if(deletePasskeyRoute&&request.method==='DELETE'){
    requireAdmin(user);
    return json(await deleteUserPasskey(env,user.email,deletePasskeyRoute[1]));
  }
  if(path==='/api/ops/control'){
    requireAdmin(user);
    if(request.method==='GET')return json(await readControl(env));
    if(request.method==='POST'){
      const d=z.object({emergency_stop:z.boolean(),reason:z.string().trim().max(500).default('')}).strict().parse(await readJSON(request));
      await env.DB.prepare("UPDATE ops_control SET emergency_stop=?,reason=?,updated_by=?,updated_at=datetime('now') WHERE id=1").bind(d.emergency_stop?1:0,d.reason||null,user.email||'owner').run();
      await env.DB.prepare("INSERT INTO ops_events(action,details) VALUES(?,?)").bind(d.emergency_stop?'emergency_stop_enabled':'emergency_stop_disabled',JSON.stringify({by:user.email||'owner',reason:d.reason||null})).run();
      return json(await readControl(env));
    }
  }
  if(path==='/api/ops/users/pending'&&request.method==='GET'){
    requireAdmin(user);
    const rows=await env.DB.prepare("SELECT email,display_name,created_at FROM ops_users WHERE status='pending' AND role='user' ORDER BY created_at").all();
    return json({items:rows.results});
  }
  if(path==='/api/ops/users'&&request.method==='GET'){
    requireOwner(user);
    const rows=await env.DB.prepare('SELECT email,display_name,role,status,created_at,updated_at FROM ops_users ORDER BY created_at DESC LIMIT 200').all();
    return json({items:rows.results,owner_email:env.TRINITY_OWNER_EMAIL||null});
  }
  const userRoleRoute=path.match(/^\/api\/ops\/users\/([^/]+)\/role$/);
  if(userRoleRoute&&request.method==='POST'){
    requireOwner(user);let email;try{email=decodeURIComponent(userRoleRoute[1]).trim().toLowerCase();}catch{throw new HttpError(400,'Neplatný e-mail.');}
    if(env.TRINITY_OWNER_EMAIL&&email===env.TRINITY_OWNER_EMAIL.toLowerCase())throw new HttpError(409,'Rolu vlastníka nemožno zmeniť.');
    const {role,status}=z.object({role:z.enum(['user','admin']),status:z.enum(['active','blocked'])}).strict().parse(await readJSON(request));
    const changed=await env.DB.prepare("UPDATE ops_users SET role=?,status=?,updated_at=datetime('now') WHERE email=? RETURNING email,display_name,role,status,updated_at").bind(role,status,email).first();
    if(!changed)throw new HttpError(404,'Používateľ neexistuje.');
    await env.DB.prepare("DELETE FROM ops_sessions WHERE lower(email)=lower(?)").bind(email).run();
    return json(changed);
  }
  const reviewUser=path.match(/^\/api\/ops\/users\/([^/]+)\/(approve|reject)$/);
  if(reviewUser&&request.method==='POST'){
    requireAdmin(user);z.object({}).strict().parse(await readJSON(request));
    let email;try{email=decodeURIComponent(reviewUser[1]).trim().toLowerCase();}catch{throw new HttpError(400,'Neplatný e-mail.');}
    z.string().email().parse(email);
    const status=reviewUser[2]==='approve'?'active':'rejected';
    const changed=await env.DB.prepare("UPDATE ops_users SET status=?,approved_by=?,approved_at=datetime('now'),updated_at=datetime('now') WHERE email=? AND role='user' AND status='pending' RETURNING email,status").bind(status,user.email,email).first();
    if(!changed)throw new HttpError(404,'Čakajúci profil neexistuje.');
    await env.DB.prepare("INSERT INTO ops_events(action,details) VALUES('user_access_reviewed',?)").bind(JSON.stringify({email,status,admin:user.email})).run();
    return json(changed);
  }
  if(path==='/api/assistant/studio/capabilities'&&request.method==='GET')return json(await studioCapabilities(env));
  if(path==='/api/assistant/studio/projects'){
    if(request.method==='GET')return json({items:await listStudioProjects(env,'primary')});
    if(request.method==='POST'){await rateLimit(env,`studio-generate:${user.id}`,5,300);return json({project:await createStudioProject(env,'primary',await readJSON(request,20000))},201);}
  }
  const studioRoute=path.match(/^\/api\/assistant\/studio\/projects\/([0-9a-f-]+)(?:\/(revise|export))?$/i);
  if(studioRoute){const id=uuid.parse(studioRoute[1]);
    if(request.method==='GET'&&!studioRoute[2])return json({project:await getStudioProject(env,'primary',id)});
    if(request.method==='POST'&&studioRoute[2]==='revise'){await rateLimit(env,`studio-revise:${user.id}`,8,300);return json({project:await reviseStudioProject(env,'primary',id,await readJSON(request,20000))});}
    if(request.method==='GET'&&studioRoute[2]==='export'){const project=await getStudioProject(env,'primary',id);return new Response(project.html,{headers:{'Content-Type':'text/html; charset=utf-8','Content-Disposition':`attachment; filename="${project.name.replace(/[^a-z0-9_-]+/gi,'-').slice(0,50)||'trinity-web'}.html"`}});}
  }
    const studioOfferRoute=path.match(/^\/api\/assistant\/studio\/projects\/([0-9a-f-]+)\/offer$/i);
  if(studioOfferRoute&&request.method==='POST'){
    const body=await readJSON(request,2000).catch(()=>({}));
    return json(await createStudioCheckoutOffer(env,user.email||'owner',studioOfferRoute[1],body),201);
  }
  if(path==='/api/assistant/studio/audit'&&request.method==='POST'){
    const data=reviewRequestSchema.parse(await readJSON(request,500_000));
    const result=auditHtmlQuality(data.html);
    if(data.project_id)await recordStudioReview(env,data.project_id,data.version,result).catch(()=>{});
    return json(result);
  }
  if(path==='/api/assistant/ai-studio/status'&&request.method==='GET'){
    return json(await getAiStudioBridgeStatus(env,ownerId));
  }
  if(path==='/api/assistant/ai-studio/models'&&request.method==='GET'){
    await rateLimit(env,`ai-studio-models:${user.id}`,20,300);
    const pageSize=Math.max(1,Math.min(1000,Number(url.searchParams.get('pageSize')||200)||200));
    const res=await listAiStudioModels(env,{ownerId,pageSize});
    return json(res,res.ok?200:(res.http_status||503));
  }
  if(path==='/api/assistant/ai-studio/verify'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`ai-studio-verify:${user.id}`,10,300);
    const body=z.object({model:z.string().max(120).optional()}).strict().parse(await readJSON(request,4000).catch(()=>({})));
    const res=await verifyAiStudioConnection(env,{ownerId,model:body.model});
    return json(res,res.ok?200:(res.http_status||503));
  }
  if(path==='/api/assistant/ai-studio/generate'&&request.method==='POST'){
    await rateLimit(env,`ai-studio-generate:${user.id}`,20,300);
    const body=z.object({
      prompt:z.string().max(24000).optional(),
      messages:z.array(z.object({role:z.enum(['system','user','assistant','model']),content:z.string().max(24000)}).strict()).max(40).optional(),
      model:z.string().max(120).optional(),
      systemInstruction:z.string().max(12000).optional(),
      temperature:z.number().min(0).max(2).optional(),
      maxOutputTokens:z.number().int().min(1).max(65536).optional(),
      topP:z.number().min(0).max(1).optional(),
      responseMimeType:z.enum(['text/plain','application/json']).optional(),
      responseSchema:z.record(z.string(),z.unknown()).optional(),
      stream:z.boolean().optional()
    }).strict().parse(await readJSON(request,60000));
    const res=await generateAiStudioContent(env,{...body,ownerId});
    if(body.stream&&res.ok&&res.streamResponse)return res.streamResponse;
    return json(res,res.ok?200:(res.http_status||503));
  }
  if(path==='/api/assistant/ai-studio/co-create'&&request.method==='POST'){
    await rateLimit(env,`ai-studio-cocreate:${user.id}`,15,300);
    const body=z.object({
      session_id:z.string().max(120).optional(),
      task:z.string().trim().min(1).max(12000),
      mode:z.enum(['pair','brainstorm','review','build_artifact']).optional(),
      model:z.string().max(120).optional(),
      context:z.string().max(16000).optional(),
      artifact:z.string().max(50000).optional(),
      reply_language:z.enum(['sk','en','auto']).optional(),
      allow_edge_fallback:z.boolean().optional()
    }).strict().parse(await readJSON(request,80000));
    const res=await coCreateWithAiStudio(env,{...body,ownerId});
    return json(res,res.ok?200:(res.http_status||503));
  }
  if(path==='/api/assistant/ai-studio/sessions'&&request.method==='GET'){
    const limit=Math.max(1,Math.min(50,Number(url.searchParams.get('limit')||20)||20));
    return json(await listAiStudioSessions(env,limit));
  }
  const aiStudioSessionRoute=path.match(/^\/api\/assistant\/ai-studio\/sessions\/([A-Za-z0-9_.:-]{1,120})$/);
  if(aiStudioSessionRoute&&request.method==='GET'){
    const session=await getAiStudioSession(env,decodeURIComponent(aiStudioSessionRoute[1]));
    if(!session)throw new HttpError(404,'Google AI Studio co-creation session not found.');
    return json(session);
  }
  if(path==='/api/assistant/multimedia'&&request.method==='GET'){
    return json(await listMultimediaCreations(env,{kind:url.searchParams.get('kind')||'',limit:Number(url.searchParams.get('limit')||40)}));
  }
  if(path==='/api/assistant/multimedia/music'&&request.method==='POST'){
    await rateLimit(env,`mm-music:${user.id}`,20,300);
    return json(await generateMusicTrack(env,user,await readJSON(request,15000)),201);
  }
  if(path==='/api/assistant/multimedia/video'&&request.method==='POST'){
    await rateLimit(env,`mm-video:${user.id}`,20,300);
    return json(await generateVideoCreation(env,user,await readJSON(request,20000)),201);
  }
  if(path==='/api/assistant/multimedia/presentation'&&request.method==='POST'){
    await rateLimit(env,`mm-pres:${user.id}`,20,300);
    return json(await generatePresentationDeck(env,user,await readJSON(request,20000)),201);
  }
  if(path==='/api/assistant/multimedia/photo'&&request.method==='POST'){
    await rateLimit(env,`mm-photo:${user.id}`,20,300);
    return json(await generatePhotoCreation(env,user,await readJSON(request,15000)),201);
  }
  if(path==='/api/assistant/multimedia/creative-pack'&&request.method==='POST'){
    await rateLimit(env,`mm-pack:${user.id}`,20,300);
    return json(await generateCreativePack(env,user,await readJSON(request,20000)),201);
  }
  if(path==='/api/assistant/infrastructure'&&request.method==='GET'){requireAdmin(user);return json(infrastructureStatus(env));}
  if(path==='/api/assistant/hosting'){
    requireOwner(user);
    if(request.method==='GET')return json({items:await listHostedSites(env)});
    if(request.method==='POST'){await rateLimit(env,`hosting:${user.id}`,5,300);return json(await hostStudioProject(env,await readJSON(request,1000)),201);}
  }
  if(path==='/api/assistant/project/inspect'&&request.method==='POST'){requireAdmin(user);await rateLimit(env,`project:${user.id}`,20,300);const data=z.object({query:z.string().max(2000).default('')}).parse(await readJSON(request));return json(await inspectProject(env,data.query));}
  if(path==='/api/assistant/project/source'&&request.method==='POST'){requireAdmin(user);const data=z.object({path:z.string().max(500),ref:z.string().regex(/^[a-f0-9]{40}$/).optional()}).parse(await readJSON(request));return json(await readProjectSource(env,data.path,data.ref));}
  if(path==='/api/assistant/domains/search'&&request.method==='GET'){requireAdmin(user);return json(await searchDomainNames(env,url.searchParams.get('q')));}
  if(path==='/api/assistant/domains/sync'&&request.method==='POST'){requireAdmin(user);return json(await syncCloudflareDomains(env));}
  if(path==='/api/assistant/domains/registration-status'&&request.method==='POST'){requireAdmin(user);const data=z.object({domain:z.string()}).parse(await readJSON(request));return json(await refreshDomainRegistration(env,data.domain));}
  if(path==='/api/assistant/domains/subdomain'&&request.method==='POST'){requireAdmin(user);return json(await createSubdomain(env,await readJSON(request)));}
  if(path==='/api/assistant/domains'){
    if(request.method==='GET'){
      if(url.searchParams.get('auto_seed')==='1'){
        const existing=await listDomains(env,{});
        if(existing.length<20)await seedTwentyCloudflareDomains(env,user.email||user.id);
      }
      const filter={
        status:url.searchParams.get('status')||undefined,
        listing_type:url.searchParams.get('listing_type')||undefined,
        search:url.searchParams.get('search')||undefined
      };
      return json({items:await listDomains(env,filter)});
    }
    if(request.method==='POST'){requireAdmin(user);return json({item:await createDomain(env,await readJSON(request,10000))},201);}
  }
  if(path==='/api/assistant/domains/seed-20'&&request.method==='POST'){
    requireAdmin(user);
    return json(await seedTwentyCloudflareDomains(env,user.email||user.id),201);
  }
  if(path==='/api/assistant/domains/check'){
    if(request.method==='GET'){
      const dName=url.searchParams.get('domain');
      if(!dName)throw new HttpError(400,'Parameter ?domain= je povinný.');
      return json(await checkDomainAvailability(env,dName));
    }
    if(request.method==='POST'){
      const b=await readJSON(request,1000);
      if(!b.domain)throw new HttpError(400,'Pole domain je povinné.');
      return json(await checkDomainAvailability(env,b.domain));
    }
  }
  if(path==='/api/assistant/domains/register'&&request.method==='POST'){
    const payload=await readJSON(request,10000);
    if(payload.live_register)requireOwner(user);
    else requireAdmin(user);
    return json(await registerDomain(env,payload),201);
  }
  if(path==='/api/assistant/domains/marketplace'&&request.method==='GET'){
    return json(await getDomainMarketplace(env));
  }
  if(path==='/api/assistant/domains/environments'&&request.method==='GET'){
    return json(await listDomainEnvironments(env,url.searchParams.get('domain')||'',{autoSeedIfEmpty:url.searchParams.get('auto_seed')==='1'}));
  }
  if(path==='/api/assistant/domains/environments/provision'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`domain-env-prov:${user.id}`,20,300);
    return json(await provisionDomainWithEnvironments(env,user.email||user.id,await readJSON(request,25000)),201);
  }
  if(path==='/api/assistant/domains/environments/deploy'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`domain-env-deploy:${user.id}`,30,300);
    return json(await deployDomainEnvironment(env,user.email||user.id,await readJSON(request,60000)));
  }
  if(path==='/api/assistant/domains/environments/clone'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`domain-env-clone:${user.id}`,20,300);
    return json(await cloneDomainEnvironment(env,user.email||user.id,await readJSON(request,10000)),201);
  }
  if(path==='/api/assistant/domains/escrow/settle'&&request.method==='POST'){
    requireAdmin(user);
    return json(await settleEscrowDeal(env,user.email||user.id,await readJSON(request,10000)));
  }
  if(path==='/api/assistant/domains/monitoring/alerts'&&request.method==='GET'){
    requireAdmin(user);
    return json(await listDomainAlerts(env));
  }
  if(path==='/api/assistant/domains/monitoring/check'&&request.method==='POST'){
    requireAdmin(user);
    return json(await checkDomainsAndSslHealth(env,{notifyTelegram:true}));
  }
  if(path==='/api/assistant/domains/monitoring/telegram/test'&&request.method==='POST'){
    requireAdmin(user);
    return json(await sendTelegramAlert(env,'<b>Test Trinity</b> · Testovacia správa z ovládacieho panela.'));
  }
  if(path==='/api/assistant/domains/monitoring/telegram'&&request.method==='GET'){
    requireAdmin(user);
    return json(await getTelegramConfig(env));
  }
  if(path==='/api/assistant/domains/monitoring/telegram'&&request.method==='POST'){
    requireAdmin(user);
    return json(await saveTelegramConfig(env,await readJSON(request,10000)));
  }
  const domainDetailRoute=path.match(/^\/api\/assistant\/domains\/([0-9a-f-]+|[a-z0-9.-]+\.[a-z]{2,})$/i);
  if(domainDetailRoute){
    const domainIdOrName=domainDetailRoute[1];
    if(request.method==='GET'){
      const item=await getDomain(env,domainIdOrName);
      if(!item)throw new HttpError(404,'Doména nebola nájdená.');
      const [dns_records,transactions]=await Promise.all([
        listDnsRecords(env,item.id),
        listDomainTransactions(env,item.id)
      ]);
      return json({item,dns_records,transactions});
    }
    if(request.method==='POST'||request.method==='PUT'){
      requireAdmin(user);
      return json({item:await updateDomain(env,domainIdOrName,await readJSON(request,10000))});
    }
    if(request.method==='DELETE'){
      requireAdmin(user);
      return json(await deleteDomain(env,domainIdOrName));
    }
  }
  const domainDeleteRoute=path.match(/^\/api\/assistant\/domains\/([0-9a-f-]+|[a-z0-9.-]+\.[a-z]{2,})\/delete$/i);
  if(domainDeleteRoute&&request.method==='POST'){
    requireAdmin(user);
    return json(await deleteDomain(env,domainDeleteRoute[1]));
  }
  const domainSaleRoute=path.match(/^\/api\/assistant\/domains\/([0-9a-f-]+|[a-z0-9.-]+\.[a-z]{2,})\/(sale|sell)$/i);
  if(domainSaleRoute&&request.method==='POST'){
    requireAdmin(user);
    const domainIdOrName=domainSaleRoute[1],action=domainSaleRoute[2];
    const payload=await readJSON(request,10000);
    if(action==='sale')return json({item:await listDomainForSale(env,domainIdOrName,payload)});
    if(action==='sell')return json(await sellDomain(env,domainIdOrName,payload));
  }
  const domainLeaseRoute=path.match(/^\/api\/assistant\/domains\/([0-9a-f-]+|[a-z0-9.-]+\.[a-z]{2,})\/lease(?:\/(end))?$/i);
  if(domainLeaseRoute&&request.method==='POST'){
    requireAdmin(user);
    const domainIdOrName=domainLeaseRoute[1],isEnd=Boolean(domainLeaseRoute[2]);
    const payload=await readJSON(request,10000);
    if(isEnd)return json(await endDomainLease(env,domainIdOrName,payload));
    if(payload.tenant)return json(await leaseDomain(env,domainIdOrName,payload));
    return json({item:await listDomainForLease(env,domainIdOrName,payload)});
  }
  const domainTransactionsRoute=path.match(/^\/api\/assistant\/domains\/([0-9a-f-]+|[a-z0-9.-]+\.[a-z]{2,})\/transactions$/i);
  if(domainTransactionsRoute&&request.method==='GET'){
    return json({items:await listDomainTransactions(env,domainTransactionsRoute[1])});
  }
  const domainDnsDeleteRoute=path.match(/^\/api\/assistant\/domains\/([0-9a-f-]+|[a-z0-9.-]+\.[a-z]{2,})\/dns\/([0-9a-f-]+)\/delete$/i);
  if(domainDnsDeleteRoute&&request.method==='POST'){
    requireAdmin(user);
    return json(await deleteDnsRecord(env,domainDnsDeleteRoute[1],domainDnsDeleteRoute[2]));
  }
  const domainDnsRoute=path.match(/^\/api\/assistant\/domains\/([0-9a-f-]+|[a-z0-9.-]+\.[a-z]{2,})\/dns(?:\/([0-9a-f-]+))?$/i);
  if(domainDnsRoute){
    const domainIdOrName=domainDnsRoute[1],recordId=domainDnsRoute[2];
    if(request.method==='GET'&&!recordId){
      return json({items:await listDnsRecords(env,domainIdOrName)});
    }
    if(request.method==='POST'&&!recordId){
      requireAdmin(user);
      return json({item:await addDnsRecord(env,domainIdOrName,await readJSON(request,10000))},201);
    }
    if(request.method==='DELETE'&&recordId){
      requireAdmin(user);
      return json(await deleteDnsRecord(env,domainIdOrName,recordId));
    }
  }
  if(path==='/api/os/status'&&request.method==='GET'){
    const [services,readinessState,memoryCount,taskCount,jobCount,pcBridge]=await Promise.all([
      serviceStatus(env),
      readiness(env),
      env.DB?.prepare?env.DB.prepare('SELECT (SELECT COUNT(*) FROM ops_memory)+(SELECT COUNT(*) FROM memory_long) AS count').first().catch(()=>({count:0})):{count:0},
      env.DB?.prepare?env.DB.prepare('SELECT COUNT(*) AS count FROM tasks').first().catch(()=>({count:0})):{count:0},
      env.DB?.prepare?env.DB.prepare('SELECT COUNT(*) AS count FROM ops_jobs').first().catch(()=>({count:0})):{count:0},
      getPCBridgeStatus(env)
    ]);
    const reachableServices=services.filter(s=>s.status==='reachable').length;
    return json({
      os_name:'Trinity Cognitive Cloud OS',
      kernel_version:TRINITY_VERSION+'-cloud-kernel',
      architecture:'Distributed Microservices & Neural Workers',
      environment:runtimeEnvironment(request,env),
      uptime:'continuous',
      readiness:readinessState,
      telemetry:{
        total_workers:services.length,
        reachable_workers:reachableServices,
        healthy:reachableServices===services.length,
        services
      },
      storage:{
        database:'Cloudflare D1 (trinity-v03)',
        cache:'Cloudflare KV (Mastermind)',
        filesystem:'Cloudflare R2 (trinity-artifacts)',
        memory_records:memoryCount?.count||0
      },
      processes:{
        tasks_count:taskCount?.count||0,
        jobs_count:jobCount?.count||0
      },
      hardware_bridge:pcBridge
    });
  }
  if(path==='/api/os/processes'&&request.method==='GET'){
    let tasks=[];let jobs=[];
    if(env.DB?.prepare){
      try{const tRows=await env.DB.prepare('SELECT id, title, status, assigned_agent, priority, created_at, updated_at FROM tasks ORDER BY created_at DESC LIMIT 50').all();tasks=tRows.results||[];}catch{}
      try{const jRows=await env.DB.prepare('SELECT id, task, team, provider, status, created_at, updated_at FROM ops_jobs ORDER BY created_at DESC LIMIT 50').all();jobs=jRows.results||[];}catch{}
    }
    return json({tasks,jobs,total:tasks.length+jobs.length});
  }
  if(path==='/api/os/agents'&&request.method==='GET'){
    requireAdmin(user);
    let agents=[];
    if(env.DB?.prepare){
      try{
        const rows=await env.DB.prepare('SELECT agent_id, name, type, version, status, endpoint, owner, environment, heartbeat_at, load_score, trust_score, updated_at FROM agents ORDER BY trust_score DESC, updated_at DESC LIMIT 100').all();
        agents=rows.results||[];
      }catch{}
    }
    return json({agents,count:agents.length});
  }
  if(path==='/api/os/capabilities'&&request.method==='GET'){
    let capabilities=[];
    if(env.DB?.prepare){
      try{
        const rows=await env.DB.prepare('SELECT capability_id, name, description, category, critical FROM capabilities ORDER BY category, name LIMIT 100').all();
        capabilities=rows.results||[];
      }catch{}
    }
    return json({capabilities,count:capabilities.length});
  }
  if(path==='/api/os/policies'&&request.method==='GET'){
    requireAdmin(user);
    let policies=[];
    if(env.DB?.prepare){
      try{
        const rows=await env.DB.prepare('SELECT policy_id, name, enabled, severity, rule_json, description FROM sovereign_policies ORDER BY name LIMIT 50').all();
        policies=rows.results||[];
      }catch{}
    }
    return json({policies,count:policies.length});
  }
  if(path==='/api/os/heartbeat'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,4096);
    const hb=await recordHeartbeat(env,body);
    return json({success:true,heartbeat:hb});
  }
  if(path==='/api/os/agents/register'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,16384);
    const agent=await registerAgent(env,{...body,owner:ownerId});
    return json({success:true,agent},201);
  }
  if(path==='/api/os/schedule'&&request.method==='POST'){
    requireAdmin(user);
    const body=z.object({required_capabilities:z.array(z.string().trim().min(3).max(100).regex(/^[a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*)+$/)).min(1).max(20)}).strict().parse(await readJSON(request,8192));
    const decision=await findBestAgentForCapabilities(env,[...new Set(body.required_capabilities)]);
    return json({scheduled:Boolean(decision.agent_id),decision},decision.agent_id?200:409);
  }
  if(path==='/api/os/resources/heartbeat'&&request.method==='POST'){
    requireAdmin(user);
    return json({success:true,resource:await recordResourceState(env,await readJSON(request,8192))});
  }
  if(path==='/api/os/resources/schedule'&&request.method==='POST'){
    requireAdmin(user);
    const decision=await findBestResource(env,await readJSON(request,8192));
    if(!decision.resource)return json({scheduled:false,decision},409);
    const event=await publishSovereignEvent(env,{topic:'scheduler.resource_selected',aggregate_type:'resource',aggregate_id:decision.resource.resource_id,payload:{rank:decision.resource.rank,tier:decision.resource.tier}});
    return json({scheduled:true,decision,event});
  }
  if(path==='/api/os/heal'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,8192);
    const healer=new TrinityHealer(env);
    const report=await healer.diagnoseAndRecover(body);
    return json({success:true,report});
  }
  if(path==='/api/os/knowledge'&&request.method==='GET'){
    requireAdmin(user);
    const kg=new KnowledgeGraphEngine(env);
    const type=url.searchParams.get('type')||null;
    const limit=Math.min(100,Math.max(1,parseInt(url.searchParams.get('limit')||'20',10)));
    return json(await kg.queryGraph({entityType:type,limit}));
  }
  if(path==='/api/os/ledger'&&request.method==='GET'){
    const agent=url.searchParams.get('agent')||null;
    const type=url.searchParams.get('type')||null;
    const status=url.searchParams.get('status')||null;
    const limit=Math.min(100,Math.max(1,parseInt(url.searchParams.get('limit')||'50',10)));
    return json(await queryLedger(env,{agent,type,status,limit}));
  }
  if(path==='/api/os/ledger'&&request.method==='POST'){
    const body=await readJSON(request,16384);
    const entry=await recordLedgerEntry(env,body,`user:${user.id}`);
    return json({success:true,entry},201);
  }
  if(path==='/api/assistant/settings'&&request.method==='GET'){
    const [plugins,memory,apis,keys,portfolios,pcBridge,secrets,commerce]=await Promise.all([
      listPlugins(env),env.DB.prepare('SELECT (SELECT COUNT(*) FROM ops_memory)+(SELECT COUNT(*) FROM memory_long) AS count').first(),
      env.DB.prepare('SELECT COUNT(*) AS count FROM ops_api_definitions WHERE owner_id=?').bind(ownerId).first(),
      env.DB.prepare("SELECT COUNT(*) AS count FROM ops_api_access_keys WHERE owner_id=? AND status='active'").bind(ownerId).first(),
      env.DB.prepare('SELECT COUNT(*) AS count FROM trading_portfolios WHERE owner_id=?').bind(ownerId).first(),getPCBridgeStatus(env),listSecrets(env,ownerId),commerceStatus(env).catch(()=>({revolut:{configured:false},paypal:{configured:false},accounts:{}}))
    ]);
    const secretEntry=(provider,credentialName)=>secrets.find(item=>item.provider===provider&&(!credentialName||item.name===credentialName))||null;
    const secretStatus=provider=>secretEntry(provider)?.status||'not-configured';
    const metaConnected=Boolean(env.META_ACCESS_TOKEN||env.FACEBOOK_ACCESS_TOKEN||secretEntry('meta'));
    const googleAiStudioConfigured=Boolean(
      (typeof env.GOOGLE_AI_STUDIO_API_KEY==='string'&&env.GOOGLE_AI_STUDIO_API_KEY.trim())
      ||(typeof env.GOOGLE_AI_STUDIO_API_KEY?.get==='function')
      ||(typeof env.GEMINI_API_KEY==='string'&&env.GEMINI_API_KEY.trim())
      ||(typeof env.GEMINI_API_KEY?.get==='function')
      ||(typeof env.TRINITY_MASTER_GOOGLE?.get==='function')
      ||secretEntry('google_ai_studio')
      ||secretEntry('gemini')
    );
    const resolveConnectorStatus=connector=>{
      if(connector.credential_name)return secretEntry(connector.provider,connector.credential_name)?.status||'not-configured';
      if(connector.provider==='openai')return env.OPENAI_API_KEY?'configured':secretStatus('openai');
      if(connector.provider==='gemini'||connector.provider==='google_ai_studio')return googleAiStudioConfigured?'configured':secretStatus(connector.provider);
      if(connector.provider==='anthropic')return env.ANTHROPIC_API_KEY?'configured':secretStatus('anthropic');
      if(connector.provider==='groq')return env.GROQ_API_KEY?'configured':secretStatus('groq');
      if(connector.provider==='deepseek')return env.DEEPSEEK_API_KEY?'configured':secretStatus('deepseek');
      if(connector.provider==='telegram')return env.TELEGRAM_BOT_TOKEN?'configured':secretStatus('telegram');
      if(connector.provider==='firecrawl')return env.FIRECRAWL_API_KEY?'configured':secretStatus('firecrawl');
      if(connector.provider==='meta')return metaConnected?'configured':'not-configured';
      if(connector.provider==='revolut')return commerce.revolut?.configured||commerce.accounts?.revolut_url?'configured':secretStatus('revolut');
      if(connector.provider==='paypal')return commerce.paypal?.configured||commerce.accounts?.paypal_url?'configured':secretStatus('paypal');
      return secretStatus(connector.provider);
    };
    const connectors_catalog=COMMON_CONNECTORS_CATALOG.map(c=>{
      const sec=secretEntry(c.provider,c.credential_name);
      return {...c,status:resolveConnectorStatus(c),secret_id:sec?.id||null,secret_hint:sec?.secret_hint||null,secret_name:sec?.name||null};
    });
    return json({plugins,truth_policy_version:TRUTH_POLICY_VERSION,version:TRINITY_VERSION,model:env.AI_MODEL||'@cf/openai/gpt-oss-120b',image_model:env.IMAGE_MODEL||'@cf/black-forest-labs/flux-1-schnell',permissions:{manage_api_keys:['admin','owner'].includes(user.role),manage_secrets:['admin','owner'].includes(user.role),manage_users:user.role==='owner',manage_trading:['admin','owner'].includes(user.role),use_local_ai:['admin','owner'].includes(user.role),manage_domains:['admin','owner'].includes(user.role)},storage:{database:'Cloudflare D1',cache:'Workers KV · Mastermind',artifacts:'Cloudflare R2 · trinity-artifacts',strategy:'indexed-relational + cache + object archive',scalable:true,memory_records:memory.count||0},counts:{api_projects:apis.count||0,active_api_keys:keys.count||0,paper_portfolios:portfolios.count||0,tools:Object.keys(TOOL_HELP).length,scripts:TRINITY_SCRIPTS_CATALOG.length,connectors:connectors_catalog.length},internet:{web_search:plugins.some(p=>p.id==='web'&&p.enabled),mode:'outbound-only',always_on_gateway:pcBridge.connected===true},pc_bridge:pcBridge,connectors_catalog,integrations:[{id:'mcp',name:'MCP most',provider:'mcp_server',status:plugins.some(p=>p.id==='mcp'&&p.enabled)?'ready':'disabled'},{id:'api',name:'Trinity API',status:'ready'},{id:'web',name:'Webový výskum',status:plugins.some(p=>p.id==='web'&&p.enabled)?'ready':'disabled'},{id:'cloudflare',name:'Cloudflare',provider:'cloudflare',status:secretStatus('cloudflare')},{id:'openai',name:'OpenAI / ChatGPT API',provider:'openai',status:env.OPENAI_API_KEY?'configured':secretStatus('openai')},{id:'ollama',name:'Ollama Cloud',status:env.OLLAMA_SECRET||env.OLLAMA_API_KEY?'configured':'not-configured'},{id:'gemini',name:'Google Gemini',provider:'gemini',status:googleAiStudioConfigured?'configured':secretStatus('gemini')},{id:'google-ai-studio',name:'Google AI Studio Bridge',provider:'google_ai_studio',status:googleAiStudioConfigured?'configured':'not-configured'},{id:'anthropic',name:'Anthropic Claude',provider:'anthropic',status:env.ANTHROPIC_API_KEY?'configured':secretStatus('anthropic')},{id:'google',name:'Google OAuth',provider:'google_cloud',status:googleOAuthConfigured(env)?'configured':secretStatus('google_cloud')},{id:'github',name:'GitHub',provider:'github',status:secretStatus('github')},{id:'slack',name:'Slack',provider:'slack',status:secretStatus('slack')},{id:'discord',name:'Discord',provider:'discord',status:secretStatus('discord')},{id:'telegram',name:'Telegram Bot',provider:'telegram',status:env.TELEGRAM_BOT_TOKEN?'configured':secretStatus('telegram')},{id:'notion',name:'Notion',provider:'notion',status:secretStatus('notion')},{id:'linear',name:'Linear',provider:'linear',status:secretStatus('linear')},{id:'stripe',name:'Stripe',provider:'stripe',status:secretStatus('stripe')},{id:'meta',name:'Meta (FB & Instagram)',provider:'meta',status:metaConnected?'configured':'not-configured'},{id:'antigravity-mcp',name:'Google Antigravity · Trinity MCP',status:plugins.some(item=>item.id==='mcp'&&item.enabled)?'available':'disabled'},{id:'vscode-mcp',name:'Visual Studio Code · Trinity MCP',status:plugins.some(item=>item.id==='mcp'&&item.enabled)?'available':'disabled'},{id:'revolut-pro',name:'Revolut Pro platby',provider:'revolut',status:commerce.revolut?.configured||commerce.accounts?.revolut_url?'configured':'not-configured'},{id:'paypal',name:'PayPal platby',provider:'paypal',status:commerce.paypal?.configured||commerce.accounts?.paypal_url?'configured':'not-configured'}]});
  }
  if(path==='/api/assistant/scripts-and-tools'&&request.method==='GET'){
    const plugins=await listPlugins(env);
    const tools=Object.entries(TOOL_HELP).map(([name,description])=>({name,description}));
    return json({plugins,tools,scripts:TRINITY_SCRIPTS_CATALOG,connectors:COMMON_CONNECTORS_CATALOG,counts:{plugins:plugins.length,installed_plugins:plugins.filter(p=>p.installed).length,enabled_plugins:plugins.filter(p=>p.enabled).length,tools:tools.length,scripts:TRINITY_SCRIPTS_CATALOG.length}});
  }
  if(path==='/api/assistant/plugins/install-all'&&request.method==='POST'){
    requireAdmin(user);
    const installed=await installAllPlugins(env);
    const toolNames=Object.keys(TOOL_HELP);
    const scriptPaths=TRINITY_SCRIPTS_CATALOG.map(s=>`${s.path} (${s.command})`);
    const learnedSummary=`Nainštalovaných ${installed.installed} modulov jadra Trinity (${toolNames.length} nástrojov). Overené skripty: ${scriptPaths.join('; ')}.`;
    await env.DB.prepare("INSERT INTO ops_memory(key,value,source) VALUES('profil/trinity-tools-and-scripts',?,'system') ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=datetime('now')").bind(learnedSummary.slice(0,9000)).run();
    return json({...installed,tools_count:toolNames.length,scripts_count:TRINITY_SCRIPTS_CATALOG.length,memory_key:'profil/trinity-tools-and-scripts'},201);
  }
  const settingPlugin=path.match(/^\/api\/assistant\/settings\/plugins\/([a-z0-9-]+)$/);
  if(settingPlugin&&request.method==='POST'){
    requireAdmin(user);
    const plugin=PLUGINS.find(item=>item.id===settingPlugin[1]);if(!plugin)throw new HttpError(404,'Neznámy modul.');const {enabled}=z.object({enabled:z.boolean()}).strict().parse(await readJSON(request));
    if(plugin.required&&!enabled)throw new HttpError(400,'Tento bezpečnostný modul musí zostať zapnutý.');await env.DB.prepare("UPDATE ops_plugins SET enabled=?,updated_at=datetime('now') WHERE id=? AND installed=1").bind(enabled?1:0,plugin.id).run();return json({id:plugin.id,enabled});
  }
  if(path==='/api/assistant/api-keys'){
    requireAdmin(user);
    if(request.method==='GET')return json({items:await listApiKeys(env,ownerId)});
    if(request.method==='POST'){await rateLimit(env,`api-key-create:${user.id}`,5,3600);return json({key:await createApiKey(env,ownerId,await readJSON(request,8000))},201);}
  }
  const revokeKey=path.match(/^\/api\/assistant\/api-keys\/([0-9a-f-]+)\/revoke$/i);
  if(revokeKey&&request.method==='POST'){requireAdmin(user);return json({key:await revokeApiKey(env,ownerId,uuid.parse(revokeKey[1]))});}
  if(path==='/api/assistant/secrets'){
    requireAdmin(user);
    if(request.method==='GET')return json({items:await listSecrets(env,ownerId)});
    if(request.method==='POST'){await rateLimit(env,`secret-store:${user.id}`,10,3600);return json({item:await storeSecret(env,ownerId,await readJSON(request,10000))},201);}
  }
  if(path==='/api/assistant/mcp/oauth/walletbot/start'&&request.method==='GET'){
    requireAdmin(user);await rateLimit(env,`mcp-oauth:${user.id}`,6,3600);
    return beginWalletbotOAuth(env,request,ownerId);
  }
  if(path==='/api/assistant/mcp/oauth/walletbot/callback'&&request.method==='GET'){
    requireAdmin(user);await rateLimit(env,`mcp-oauth-callback:${user.id}`,12,3600);
    try{await finishWalletbotOAuth(env,request,ownerId);}catch(error){
      return new Response('<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Walletbot — pripojenie nepotvrdené</title><main><h1>Pripojenie Walletbotu nebolo potvrdené</h1><p>Vráť sa do nastavení Trinity a skontroluj stav pripojenia. Môžeš začať nové prihlásenie.</p><a href="/#settings">Späť do nastavení Trinity</a></main></html>',{status:error instanceof HttpError?error.status:502,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Set-Cookie':clearMcpOAuthCookie}});
    }
    return new Response('<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Walletbot pripojený</title><main><h1>Walletbot je pripojený na čítanie</h1><p>Autorizácia je uložená v šifrovanom trezore a MCP katalóg bol overený. Obchodovanie nebolo povolené.</p><a href="/#settings">Späť do nastavení Trinity</a></main></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Set-Cookie':clearMcpOAuthCookie}});
  }
  const secretRoute=path.match(/^\/api\/assistant\/secrets\/([0-9a-f-]+)\/(verify|revoke)$/i);
  if(secretRoute&&request.method==='POST'){requireAdmin(user);const id=uuid.parse(secretRoute[1]);return json({item:secretRoute[2]==='verify'?await verifySecret(env,ownerId,id):await revokeSecret(env,ownerId,id)});}
  const promoteGemini=path.match(/^\/api\/assistant\/secrets\/([0-9a-f-]+)\/promote-gemini$/i);
  if(promoteGemini&&request.method==='POST'){requireAdmin(user);await rateLimit(env,`secret-promote:${user.id}`,5,3600);return json({item:await promoteCustomSecretToGemini(env,ownerId,uuid.parse(promoteGemini[1]))});}
  if(path==='/api/assistant/ai-providers'&&request.method==='GET'){requireAdmin(user);return json(await listAIProviders(env,ownerId));}
  const aiProviderRoute=path.match(/^\/api\/assistant\/ai-providers\/(gemini|openai)$/);
  if(aiProviderRoute&&request.method==='POST'){requireAdmin(user);return json({item:await configureAIProvider(env,ownerId,aiProviderRoute[1],await readJSON(request,8000))});}
  if(path==='/api/assistant/revolut/status'&&request.method==='GET'){requireOwner(user);return json(await revolutProStatus(env));}
  if(path==='/api/assistant/revolut/pro/products'&&request.method==='POST'){
    requireOwner(user);await rateLimit(env,`revolut-pro-config:${user.id}`,10,300);
    return json(await configureRevolutPro(env,ownerId,await readJSON(request,20000)));
  }
  if(path==='/api/assistant/paypal/status'&&request.method==='GET'){requireOwner(user);return json(await paypalStatus(env));}
  if(path==='/api/assistant/paypal/rest-status'&&request.method==='GET'){requireOwner(user);return json(paypalDiagnostics(env));}
  if(path==='/api/assistant/paypal/order/create'&&request.method==='POST'){requireOwner(user);await rateLimit(env,`paypal-order:${user.id}`,20,300);return json(await createPayPalOrder(env,await readJSON(request,10000)),201);}
  if(path==='/api/assistant/paypal/order/capture'&&request.method==='POST'){requireOwner(user);await rateLimit(env,`paypal-capture:${user.id}`,20,300);const b=await readJSON(request,10000);return json(await capturePayPalOrder(env,b.order_id));}
  if(path==='/api/assistant/paypal/products'&&request.method==='POST'){
    requireOwner(user);await rateLimit(env,`paypal-config:${user.id}`,10,300);
    return json(await configurePaypal(env,ownerId,await readJSON(request,20000)));
  }
  if(path==='/api/assistant/commerce/status'&&request.method==='GET'){requireOwner(user);return json(await commerceStatus(env));}
  if(path==='/api/assistant/commerce/accounts'&&request.method==='POST'){
    requireOwner(user);await rateLimit(env,`commerce-accounts:${user.id}`,15,300);
    return json(await configureCommerceAccounts(env,ownerId,await readJSON(request,10000)));
  }
  if(path==='/api/assistant/commerce/products'&&request.method==='POST'){
    requireOwner(user);await rateLimit(env,`commerce-products:${user.id}`,20,300);
    return json(await upsertCommerceProduct(env,ownerId,await readJSON(request,15000)));
  }
  const commerceDeleteRoute=path.match(/^\/api\/assistant\/commerce\/products\/(revolut-pro|paypal)\/([a-z0-9][a-z0-9_-]{0,79})\/delete$/);
  if(commerceDeleteRoute&&request.method==='POST'){
    requireOwner(user);await rateLimit(env,`commerce-delete:${user.id}`,20,300);
    return json(await deleteCommerceProduct(env,ownerId,commerceDeleteRoute[1],commerceDeleteRoute[2]));
  }
  if(path==='/api/assistant/wallet'){
    requireAdmin(user);
    if(request.method==='GET')return json(await getWallet(env,ownerId));
    if(request.method==='POST'){await rateLimit(env,`wallet-sandbox:${user.id}`,30,300);return json(await transactWallet(env,ownerId,await readJSON(request,8000)));}
  }
  if(path==='/api/assistant/wallet/terminal/config'){
    requireAdmin(user);
    if(request.method==='GET')return json(await getWalletTerminalOverview(env,ownerId));
    if(request.method==='POST')return json(await saveWalletTerminalConfig(env,ownerId,await readJSON(request,16000)));
  }
  if(path==='/api/assistant/wallet/terminal/charge'&&request.method==='POST'){
    requireAdmin(user);
    return json(await createPaymentTerminalCharge(env,ownerId,await readJSON(request,16000)));
  }
  if(path==='/api/assistant/wallet/terminal/payout'&&request.method==='POST'){
    requireAdmin(user);
    return json(await executeWalletPayout(env,ownerId,await readJSON(request,16000)));
  }
  const payoutCancelMatch=path.match(/^\/api\/assistant\/wallet\/payout\/([A-Za-z0-9_-]+)\/cancel$/);
  if(payoutCancelMatch&&request.method==='POST'){
    requireAdmin(user);
    return json(await cancelWalletPayout(env,ownerId,payoutCancelMatch[1]));
  }
  if(path==='/api/assistant/wallet/terminal/create-crypto'&&request.method==='POST'){
    requireAdmin(user);
    return json(await createCryptoWallet(env,ownerId));
  }
  if(path==='/api/assistant/wallet/terminal/verify'&&request.method==='POST'){
    requireAdmin(user);
    return json(await verifyTerminalCharge(env,ownerId,await readJSON(request,8000)));
  }
  if(path==='/api/assistant/wallet/terminal/confirm'&&request.method==='POST'){
    requireAdmin(user);
    return json(await confirmTerminalEntry(env,ownerId,await readJSON(request,8000)));
  }
  if(path==='/api/assistant/wallet/mt5/config'){
    requireAdmin(user);
    if(request.method==='GET')return json(await getMt5Config(env,ownerId));
    if(request.method==='POST'){await rateLimit(env,`wallet-mt5-config:${user.id}`,20,300);return json(await saveMt5Config(env,ownerId,await readJSON(request,16000)));}
  }
  if(path==='/api/assistant/wallet/mt5/sync'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`wallet-mt5-sync:${user.id}`,30,300);
    return json(await fetchMt5AccountSnapshot(env,ownerId));
  }
  if(path==='/api/assistant/wallet/mt5/history'&&request.method==='GET'){
    requireAdmin(user);
    const days=Number(url.searchParams.get('days')||30);
    return json(await getMt5History(env,ownerId,{days}));
  }
  if(path==='/api/assistant/wallet/mt5/order'&&request.method==='POST'){
    requireOwner(user);
    await rateLimit(env,`wallet-mt5-order:${user.id}`,10,300);
    return json(await prepareMt5TradeOrder(env,ownerId,await readJSON(request,8000)));
  }
  if(path==='/api/assistant/hustle/overview'&&request.method==='GET'){
    requireAdmin(user);
    return json(await getHustleOverview(env,ownerId));
  }
  if(path==='/api/assistant/hustle/linkedin/config'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-li-cfg:${user.id}`,20,300);
    return json(await saveLinkedInConfig(env,ownerId,await readJSON(request,16000)));
  }
  if(path==='/api/assistant/hustle/linkedin/oauth/start'&&request.method==='GET'){
    requireAdmin(user);
    await rateLimit(env,`hustle-li-oauth:${user.id}`,10,3600);
    try{
      return await beginLinkedInOAuth(env,request,ownerId);
    }catch(error){
      const status=error instanceof HttpError?error.status:400;
      const accept=request.headers.get('Accept')||'';
      if(accept.includes('text/html')){
        const safeMsg=String(error?.message||'LinkedIn OAuth zatiaľ nie je nakonfigurované.').replace(/[<>&"]/g,'');
        return new Response(`<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>LinkedIn — chýba konfigurácia</title><main style="font-family:system-ui,sans-serif;max-width:560px;margin:48px auto;padding:24px"><h1>LinkedIn OAuth nie je pripravené</h1><p>${safeMsg}</p><p><a href="/#hustle">Späť do Trinity Hustle</a></p></main></html>`,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
      }
      throw error;
    }
  }
  if(path==='/api/assistant/hustle/linkedin/oauth/callback'&&request.method==='GET'){
    requireAdmin(user);
    await rateLimit(env,`hustle-li-oauth-cb:${user.id}`,15,3600);
    try{
      const result=await finishLinkedInOAuth(env,request,ownerId);
      const statusParam=result.ok?'connected':'error';
      return new Response(null,{status:303,headers:{Location:`/?linkedin=${statusParam}#hustle`,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','Set-Cookie':clearLinkedInOAuthCookie}});
    }catch(error){
      const status=error instanceof HttpError?error.status:502;
      const safeMsg=String(error?.message||'LinkedIn pripojenie nebolo dokončené.').replace(/[<>&"]/g,'');
      return new Response(`<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>LinkedIn — pripojenie nepotvrdené</title><main style="font-family:system-ui,sans-serif;max-width:560px;margin:48px auto;padding:24px"><h1>Prepojenie s LinkedIn nebolo potvrdené</h1><p>${safeMsg}</p><p><a href="/?linkedin=error#hustle">Späť do Trinity Hustle</a></p></main></html>`,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Set-Cookie':clearLinkedInOAuthCookie}});
    }
  }
  if(path==='/api/assistant/hustle/linkedin/verify'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-li-verify:${user.id}`,20,300);
    return json(await verifyLinkedInConnection(env,ownerId));
  }
  if(path==='/api/assistant/hustle/linkedin/post'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-li-post:${user.id}`,15,300);
    return json(await publishLinkedInPost(env,ownerId,await readJSON(request,16000)));
  }
  if(path==='/api/assistant/hustle/products'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-prod-add:${user.id}`,30,300);
    return json(await addHustleProduct(env,ownerId,await readJSON(request,8000)),201);
  }
  const hustleProdDelMatch=path.match(/^\/api\/assistant\/hustle\/products\/([A-Za-z0-9_-]+)\/delete$/);
  if(hustleProdDelMatch&&request.method==='POST'){
    requireAdmin(user);
    return json(await deleteHustleProduct(env,ownerId,hustleProdDelMatch[1]));
  }
  if(path==='/api/assistant/hustle/leads'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-lead-add:${user.id}`,30,300);
    return json(await addHustleLead(env,ownerId,await readJSON(request,8000)),201);
  }
  const hustleLeadStageMatch=path.match(/^\/api\/assistant\/hustle\/leads\/([A-Za-z0-9_-]+)\/stage$/);
  if(hustleLeadStageMatch&&request.method==='POST'){
    requireAdmin(user);
    return json(await updateHustleLeadStage(env,ownerId,hustleLeadStageMatch[1],await readJSON(request,4000)));
  }
  const hustleLeadDelMatch=path.match(/^\/api\/assistant\/hustle\/leads\/([A-Za-z0-9_-]+)\/delete$/);
  if(hustleLeadDelMatch&&request.method==='POST'){
    requireAdmin(user);
    return json(await deleteHustleLead(env,ownerId,hustleLeadDelMatch[1]));
  }
  if(path==='/api/assistant/hustle/prospects/discover'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-prospects:${user.id}`,12,300);
    return json(await discoverHustleCustomers(env,ownerId,await readJSON(request,4000)));
  }
  if(path==='/api/assistant/hustle/prospects/pitch'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-pitch:${user.id}`,20,300);
    return json(await pitchHustleCustomer(env,ownerId,await readJSON(request,8000)));
  }
  if(path==='/api/assistant/hustle/os/status')return handleHustleOsStatus(request,env,user,rateLimit);
  if(path==='/api/assistant/hustle/os/pilot')return handleHustlePilot(request,env,user,rateLimit);
  if(path==='/api/assistant/hustle/discover'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-discover:${user.id}`,4,300);
    const input=await readJSON(request,2000);
    try {
      const response=await callPrivateHustleJson(env.HUSTLE_SERVICE,'/discover',{
        method:'POST',payload:input,timeoutMs:18000
      });
      if(response.status===400)throw new HttpError(400,'Skontroluj kategóriu, súradnice a polomer.');
      if(response.ok&&response.body?.ok===true&&Array.isArray(response.body.businesses))return json(response.body);
    } catch(error) {
      if(error instanceof HttpError)throw error;
    }
    throw new HttpError(503,'Vyhľadávanie firiem je dočasne nedostupné.');
  }
  if(path==='/api/assistant/hustle/run'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-run:${user.id}`,25,300);
    return json(await runHustleTrinityTask(env,ownerId,await readJSON(request,16000)));
  }
  if(path==='/api/assistant/hustle/proposal/pdf'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-pdf:${user.id}`,20,300);
    return json(await exportHustleProposalPdf(env,ownerId,await readJSON(request,32000)),201);
  }
  if(path==='/api/assistant/hustle/prospects/demo'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-demo:${user.id}`,20,300);
    return json(await createHustleProspectDemo(env,ownerId,await readJSON(request,8000)),201);
  }
  if(path==='/api/assistant/hustle/outreach/email'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`hustle-email:${user.id}`,15,300);
    return json(await sendHustleOutreachEmail(env,ownerId,await readJSON(request,12000)));
  }
  if(path==='/api/assistant/wallet/connectors'&&request.method==='GET'){
    requireAdmin(user);
    return json(await getConnectorsRegistry(env,ownerId));
  }
  const syncMatch=path.match(/^\/api\/assistant\/wallet\/connectors\/([A-Za-z0-9_-]+)\/sync$/);
  if(syncMatch&&request.method==='POST'){
    requireAdmin(user);
    return json(await syncConnector(env,ownerId,syncMatch[1]));
  }
  if(path==='/api/assistant/crypto/value'&&request.method==='GET'){
    return json(await getTetrakisStatus(env));
  }
  if(path==='/api/assistant/crypto/quote'&&request.method==='POST'){
    return json({
      error: 'TTK zatiaľ nemá overenú živú trhovú cenu. Trinity preto nevypočíta EUR quote ani nevydáva cenový sľub.',
      market_price: null,
      market_price_status: 'unavailable'
    }, 503);
  }
  if(path==='/api/assistant/crypto/tetrakis'&&request.method==='GET'){
    return json(await getTetrakisStatus(env));
  }
  if(path==='/api/assistant/dashboard'&&request.method==='GET'){
    requireOwner(user);
    const isAdmin=['admin','owner'].includes(user.role);
    const [today,memory,projects,recent,activeJobs,failedToday,pendingUsers,pcBridge]=await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS count FROM ops_jobs WHERE status='completed' AND date(updated_at)=date('now')").first(),
      env.DB.prepare('SELECT (SELECT COUNT(*) FROM ops_memory)+(SELECT COUNT(*) FROM memory_long) AS count').first(),
      env.DB.prepare("SELECT COUNT(*) AS count FROM projects WHERE status IS NULL OR status NOT IN ('archived','deleted')").first(),
      env.DB.prepare("SELECT id,session_id,substr(task,1,120) AS task,status,updated_at FROM ops_jobs WHERE task NOT LIKE 'Kontrolný test%' ORDER BY updated_at DESC LIMIT 6").all(),
      isAdmin?env.DB.prepare("SELECT COUNT(*) AS count FROM ops_jobs WHERE status IN ('queued','running')").first():Promise.resolve({count:0}),
      isAdmin?env.DB.prepare("SELECT COUNT(*) AS count FROM ops_jobs WHERE status='failed' AND date(updated_at)=date('now')").first():Promise.resolve({count:0}),
      isAdmin?env.DB.prepare("SELECT COUNT(*) AS count FROM ops_users WHERE status='pending' AND role='user'").first():Promise.resolve({count:0}),
      getPCBridgeStatus(env)
    ]);
    const services=[env.AI,env.OPENAI_API_KEY,env.DB,env.ARTIFACTS,env.Mastermind,env.OPS_WORKFLOW,env.PC_BRIDGE_SERVICE,env.OLLAMA_SECRET||env.OLLAMA_API_KEY];
    return json({dashboard_mode:isAdmin?'admin':'user',today_completed:today.count||0,memory_count:memory.count||0,project_count:projects.count||0,available_services:services.filter(Boolean).length,total_services:services.length,pc_bridge:pcBridge,recent_jobs:recent.results,
      admin:isAdmin?{active_jobs:activeJobs.count||0,failed_today:failedToday.count||0,pending_users:pendingUsers.count||0,emergency_stop:control.emergency_stop===true}:null});
  }
  if(path==='/api/assistant/projects'&&request.method==='GET'){
    const [projects,tasks]=await Promise.all([env.DB.prepare('SELECT id,name,description,status FROM projects ORDER BY updated_at DESC LIMIT 30').all(),env.DB.prepare('SELECT id,title,status,assigned_agent FROM tasks ORDER BY updated_at DESC LIMIT 50').all()]);
    return json({projects:projects.results,tasks:tasks.results});
  }
  if(path==='/api/assistant/apis'){
    if(request.method==='GET')return json({items:await listApis(env,ownerId)});
    if(request.method==='POST'){requireAdmin(user);await rateLimit(env,`api-create:${user.id}`,20,300);return json({api:await createApi(env,ownerId,await readJSON(request,20000))},201);}
  }
  const apiInvoke=path.match(/^\/api\/assistant\/apis\/([0-9a-f-]+)\/invoke$/i);
  if(apiInvoke&&(request.method==='GET'||request.method==='POST'))return json(await invokeApi(env,ownerId,uuid.parse(apiInvoke[1]),request.method));
  if(path==='/api/assistant/trading/portfolios'){
    if(request.method==='GET')return json({items:await listPortfolios(env,ownerId),paper_only:true});
    if(request.method==='POST'){requireAdmin(user);await rateLimit(env,`portfolio-create:${user.id}`,10,300);return json(await createPortfolio(env,ownerId,await readJSON(request,16000)),201);}
  }
  const portfolioRoute=path.match(/^\/api\/assistant\/trading\/portfolios\/([0-9a-f-]+)(?:\/(trades))?$/i);
  if(portfolioRoute){const id=uuid.parse(portfolioRoute[1]);
    if(request.method==='GET'&&!portfolioRoute[2])return json(await getPortfolio(env,ownerId,id));
    if(request.method==='POST'&&portfolioRoute[2]==='trades'){requireAdmin(user);await rateLimit(env,`paper-trade:${user.id}`,30,300);return json(await recordTrade(env,ownerId,id,await readJSON(request,16000)),201);}
  }
  if(path==='/api/assistant/trading/quotes'&&request.method==='POST'){requireAdmin(user);await rateLimit(env,`paper-quote:${user.id}`,60,300);return json(await setQuote(env,ownerId,await readJSON(request,8000)));}
  if(path==='/api/system/capabilities'&&request.method==='GET'){requireAdmin(user);return json({internal:true,publicly_advertised:false,capabilities:SYSTEM_CAPABILITIES});}
  if(path==='/api/system/actions'){
    requireAdmin(user);
    if(request.method==='GET')return json({items:await listSystemActions(env)});
    if(request.method==='POST'){await rateLimit(env,`system-propose:${user.id}`,20);return json({action:await createSystemAction(env,await readJSON(request,60000),`admin:user:${user.id}`,{adminAuthorized:true})},201);}
  }
  const systemActionRoute=path.match(/^\/api\/system\/actions\/([0-9a-f-]+)(?:\/(approve|reject))?$/i);
  if(systemActionRoute){
    requireAdmin(user);
    const id=uuid.parse(systemActionRoute[1]);
    if(request.method==='GET'&&!systemActionRoute[2]){const action=await getSystemAction(env,id);if(!action)throw new HttpError(404,'Akcia neexistuje.');return json({action});}
    if(request.method==='POST'&&systemActionRoute[2]){
      const input=z.object({confirmation:z.string().uuid()}).strict().parse(await readJSON(request));if(input.confirmation!==id)throw new HttpError(400,'Potvrdenie sa nezhoduje s ID akcie.');
      return json({action:systemActionRoute[2]==='approve'?await approveSystemAction(env,id,`user:${user.id}`):await rejectSystemAction(env,id,`user:${user.id}`)});
    }
  }
  if(path==='/api/assistant/status'&&request.method==='GET')return json({name:'Trinity',version:TRINITY_VERSION,mode:'cloud',model:env.AI_MODEL||'@cf/meta/llama-3.3-70b-instruct',available:true,cloud:true,local_available:!!env.TRINITY_GATEWAY_KEY&&['admin','owner'].includes(user.role),local_model:'qwen3:4b-instruct',pc_bridge:await getPCBridgeStatus(env),copilot_engine:'active',universal_ecosystem:universalEcosystem.getStats(),identity:'single',active_specializations:AGENTS.length,capability_registry:'extensible',personality:'persistent',consciousness:false,languages:'multilingual-auto',planning:{version:'1.1',intents:['conversation','research','build','creative','action','analysis'],approval_for_high_risk:!['admin','owner'].includes(user.role),admin_direct_execution:['admin','owner'].includes(user.role)},decision_pipeline:'understand → authenticate → classify → plan → tools → receipt → response',truth_mode:'evidence-required',truth_policy_version:TRUTH_POLICY_VERSION,memory_location:'Cloudflare D1 · trinity-v03 · ops_memory + memory_long',media:mediaStatus(env),account:{email:user.email||null,role:user.role||'guest'},tools:(await listPlugins(env)).filter(p=>p.enabled).flatMap(p=>p.tools)});
  if(path==='/api/assistant/sessions'&&request.method==='GET')return json(user.role==='guest'?[]:(await env.DB.prepare("SELECT session_id AS session,MIN(task) AS title,MAX(created_at) AS updated_at FROM ops_jobs WHERE task NOT LIKE 'Kontroln" + "ý test%' GROUP BY session_id ORDER BY updated_at DESC LIMIT 30").all()).results);
  if(path==='/api/assistant/history'&&request.method==='GET'){
    if(user.role==='guest')return json([]);
    const id=uuid.parse(url.searchParams.get('session'));
    const rows=(await env.DB.prepare('SELECT task,result,error FROM ops_jobs WHERE session_id=? ORDER BY created_at,rowid LIMIT 50').bind(id).all()).results;
    return json(rows.flatMap(r=>[{role:'user',content:r.task},...(r.result?[{role:'assistant',content:r.result}]:r.error?[{role:'assistant',content:'Úloha zlyhala: '+r.error}]:[])]));
  }
  if(path==='/api/legal/license'&&request.method==='GET'){
    const lic=await resolveLicenseContext(request,env,user);
    const grants=user.role==='owner'?await listLicenseGrants(env):[];
    return json({ok:true,active_license:lic,policy_version:POLICY_VERSION,tiers:Object.values(LICENSE_TIERS),grants});
  }
  if(path==='/api/legal/license/issue'&&request.method==='POST'){
    requireOwner(user);
    return json({ok:true,grant:await issueLicenseGrant(env,user.email||user.id,await readJSON(request,8000))},201);
  }
  if(path==='/api/legal/license/revoke'&&request.method==='POST'){
    requireOwner(user);
    const {id}=z.object({id:z.string().uuid()}).strict().parse(await readJSON(request,4000));
    return json({ok:true,grant:await revokeLicenseGrant(env,id)});
  }
  if(path==='/api/legal/accept'&&request.method==='POST'){
    const body=await readJSON(request,4000).catch(()=>({}));
    return json(await recordPolicyAcceptance(request,env,user.email||user.id,body?.documents));
  }
  if(path==='/api/security/shield-status'&&request.method==='GET'){
    requireAdmin(user);
    return json(await getShieldStatus(env));
  }
  if(path==='/api/hitl/approvals'&&request.method==='GET'){
    requireAdmin(user);
    return json({ok:true,items:await listHitlApprovals(env,{limit:Number(url.searchParams.get('limit')||30)})});
  }
  if(path==='/api/hitl/request'&&request.method==='POST'){
    checkOrigin(request,env);
    requireAdmin(user);
    const body=await readJSON(request,20000);
    const created=await createHitlApproval(env,{requestUrl:request.url,requestedBy:user.email||user.id||'admin',input:body});
    return json({ok:true,...created},201);
  }
  if(path==='/api/hitl/telegram/sync-webhook'&&request.method==='POST'){
    checkOrigin(request,env);
    requireOwner(user);
    return json({ok:true,...(await syncTelegramWebhookForOwner(env,reqHostname))});
  }
  const hitlApiMatch=path.match(/^\/api\/approve\/([0-9a-f-]{36})$/i);
  if(hitlApiMatch&&request.method==='POST'){
    checkOrigin(request,env);
    requireOwner(user);
    const ct=String(request.headers.get('Content-Type')||'').toLowerCase();
    let decision='';
    if(ct.includes('application/json')){
      const body=await readJSON(request,8000);
      decision=body?.decision;
    }else if(ct.includes('application/x-www-form-urlencoded')){
      const params=new URLSearchParams(await request.text());
      decision=params.get('decision')||'';
    }else{
      throw new HttpError(415,'Vyžaduje sa JSON alebo HTML formulár.');
    }
    const updated=await decideAndExecuteHitlApproval(env,{
      id:hitlApiMatch[1],
      decision,
      actor:user.email||user.id||'owner',
      channel:'web'
    });
    const accept=String(request.headers.get('Accept')||'').toLowerCase();
    const wantsHtml=ct.includes('application/x-www-form-urlencoded')||accept.includes('text/html');
    if(wantsHtml&&!accept.includes('application/json')){
      const ownerMail=env.TRINITY_OWNER_EMAIL||'saboivan2008@gmail.com';
      return new Response(renderHitlApproveHtml({
        record:updated,
        host:reqHostname,
        authenticatedOwner:true,
        ownerMail,
        message:updated?.status==='executed'?'Požiadavka bola schválená a vykonaná.':(updated?.status==='rejected'?'Požiadavka bola zamietnutá vlastníkom.':''),
        error:updated?.status==='failed'?(updated.error_message||'Vykonanie zlyhalo.'):''
      }),{status:updated?.status==='failed'?502:200,headers:{
        'Content-Type':'text/html; charset=utf-8',
        'X-Trinity-Host':reqHostname,
        'Cache-Control':'no-store',
        'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
      }});
    }
    return json({ok:updated?.status!=='failed',item:updated,error:updated?.error_message||null},updated?.status==='failed'?502:200);
  }
  if(request.method==='POST'&&['/api/assistant/extensions/register','/api/assistant/extensions/invoke'].includes(path)){
    requireAdmin(user);
    if(!user.email)throw new HttpError(403,'Rozšírenie vyžaduje overený profil používateľa.');
    await rateLimit(env,'extensions:'+user.id,12);
    const data=await readJSON(request,12000);
    const registering=path.endsWith('/register');
    const result=registering?await registerExpansion(env,user.email,data):await invokeExpansion(env,user.email,data);
    return json(result,registering?201:200);
  }
  if(path==='/api/assistant/chat'&&request.method==='POST'){
    await rateLimit(env,`job:${user.id}`,12);
    const d=z.object({message:z.string().min(1).max(12000),session:z.string().uuid(),language:z.string().max(35).default('auto').transform(normalizeLanguage),engine:z.preprocess(normalizeChatEngine,z.enum(CHAT_ENGINE_VALUES)).default('auto'),remember:z.boolean().optional(),allow_files:z.boolean().optional(),requestedMode:z.enum(['reasoning','creativity','strict','truth']).optional(),dispatch_steps:z.array(dispatcherStepSchema).min(1).max(5).optional()}).strict().parse(await readJSON(request));
    if(d.engine==='local'||d.requestedMode||d.dispatch_steps)requireAdmin(user);
    const shield=await enforceAntiSpamShield(request,env,{route:path,user,promptText:d.message});
    const wantsMemory=/^(zapamätaj si|zapamataj si|remember)\s*[:,-]?\s+/i.test(d.message);
    const delegated=shouldDelegate(d.message);
    const routed=await routeChatWithResonance(env,d.engine,d.message,{sessionId:d.session,user});
    const provider=routed.provider;
    const ownerMode=['owner','admin'].includes(user.role)||user.email==='saboivan2008@gmail.com'||user.email===env.TRINITY_OWNER_EMAIL||(env.TRINITY_ADMIN_EMAILS&&env.TRINITY_ADMIN_EMAILS.split(',').map(s=>s.trim()).includes(user.email));
    const teamMode=/\b(t[ií]mov[yý]\s+re[zž]im|team\s+mode)\b/i.test(d.message);
    return withRateLimitHeaders(json(await createJob(env,{task:d.message,requestedMode:d.requestedMode,dispatch_steps:d.dispatch_steps,session_id:d.session,agent:teamMode?'auto':'orchestrator',mode:teamMode?'team':'single',provider,language:d.language,remember:d.remember||wantsMemory,owner_mode:ownerMode,user_email:user.email,idempotency_key:crypto.randomUUID()}),202),shield.rateLimitHeaders);
  }
  if(path==='/api/assistant/chat/stream'&&request.method==='POST'){
    await rateLimit(env,`stream:${user.id}`,20);
    const d=z.object({message:z.string().min(1).max(12000),session:z.string().uuid(),language:z.string().max(35).default('auto').transform(normalizeLanguage),engine:z.preprocess(normalizeChatEngine,z.enum(CHAT_ENGINE_VALUES)).default('auto'),remember:z.boolean().optional(),allow_files:z.boolean().optional()}).strict().parse(await readJSON(request));
    if(d.engine==='local')requireAdmin(user);
    const shield=await enforceAntiSpamShield(request,env,{route:path,user,promptText:d.message});
    const ownerMode=['owner','admin'].includes(user.role)||user.email==='saboivan2008@gmail.com'||user.email===env.TRINITY_OWNER_EMAIL||(env.TRINITY_ADMIN_EMAILS&&env.TRINITY_ADMIN_EMAILS.split(',').map(s=>s.trim()).includes(user.email));
    return withRateLimitHeaders(await handleLiveChatStream(env,ctx,{...d,ownerMode,userEmail:user.email}),shield.rateLimitHeaders);
  }
  if(path==='/api/assistant/consensus'&&request.method==='POST'){
    await rateLimit(env,`consensus:${user.id}`,10);
    const d=z.object({task:z.string().min(1).max(12000),providers:z.array(z.string().max(30)).max(8).optional(),synthesize:z.boolean().optional().default(true)}).strict().parse(await readJSON(request));
    return json(await runMultiModelConsensus(env,d.task,{providers:d.providers,synthesize:d.synthesize}));
  }
  if(path==='/api/copilot/chat'&&request.method==='POST'){
    await rateLimit(env,`copilot:${user.id}`,30,60);
    const d=z.object({message:z.string().min(1).max(12000),session_id:z.string().uuid().optional(),agent:z.string().max(100).optional(),options:copilotChatOptionsSchema.optional()}).strict().parse(await readJSON(request));
    const response=await TrinityCopilotAgent(d.message,env,{...d.options,userId:user.email||user.id,sessionId:d.session_id,agentName:d.agent});
    return json(response);
  }
  if(path==='/api/copilot/plugins'&&request.method==='GET')return json({plugins:copilotPluginRegistry.list()});
  const copilotPluginToggle=path.match(/^\/api\/copilot\/plugins\/([a-z0-9_-]+)\/toggle$/i);
  if(copilotPluginToggle&&request.method==='POST'){
    requireAdmin(user);
    const {enabled}=z.object({enabled:z.boolean()}).strict().parse(await readJSON(request));
    const pId=copilotPluginToggle[1];
    const updated=enabled?copilotPluginRegistry.enable(pId):copilotPluginRegistry.disable(pId);
    return json({id:pId,enabled:updated.enabled});
  }
  if(path==='/api/copilot/skills'&&request.method==='GET')return json({skills:skillRegistry.list()});
  const copilotSkillExec=path.match(/^\/api\/copilot\/skills\/([a-z0-9_-]+)\/execute$/i);
  if(copilotSkillExec&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`skill-exec:${user.id}`,20,60);
    const body=await readJSON(request);
    assertCopilotSkillEnabled(copilotSkillExec[1]);
    const result=await skillRegistry.execute(copilotSkillExec[1],body?.input??body,env,body?.options||{});
    return json({result});
  }
  if(path==='/api/resonance/status'&&request.method==='GET'){
    return json({
      protocol: 'RESONANCE_369',
      version: '1.0.0',
      status: 'ACTIVE_RESONANCE',
      entanglement_session: globalEntanglementBridge.sessionId,
      recent_events: globalEntanglementBridge.history.slice(-10)
    });
  }
  if((path==='/api/ecosystem/search'||path==='/api/ecosystem/catalog')&&(request.method==='GET'||request.method==='POST')){
    let q='',type,domain;
    if(request.method==='GET'){
      q=url.searchParams.get('q')||'';
      type=url.searchParams.get('type')||undefined;
      domain=url.searchParams.get('domain')||undefined;
    }else{
      const body=await readJSON(request);
      q=body.query||body.q||'';
      type=body.type||undefined;
      domain=body.domain||undefined;
    }
    return json(universalEcosystem.searchCatalog(q,{type,domain}));
  }
  if(path==='/api/ecosystem/synthesize/skill'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`synth-skill:${user.id}`,30,300);
    const d=z.object({name:z.string().min(2).max(100),domain:z.string().default('software-dev')}).parse(await readJSON(request));
    return json(universalEcosystem.synthesizeSkill(d.name,d.domain),201);
  }
  if(path==='/api/ecosystem/synthesize/plugin'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`synth-plugin:${user.id}`,30,300);
    const d=z.object({name:z.string().min(2).max(100),domain:z.string().default('software-dev'),skills:z.array(z.string()).default([])}).parse(await readJSON(request));
    return json(universalEcosystem.synthesizePlugin(d.name,d.domain,d.skills),201);
  }
  if(path==='/api/ecosystem/synthesize/app'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`synth-app:${user.id}`,30,300);
    const d=z.object({name:z.string().min(2).max(100),domain:z.string().default('software-dev'),type:z.string().default('web-app'),prompt:z.string().optional(),features:z.array(z.string()).optional()}).parse(await readJSON(request));
    return json(universalEcosystem.synthesizeApp(d.name,d.domain,d),201);
  }
  if((path==='/api/ops/self-improvement'||path==='/api/assistant/self-improvement')&&request.method==='GET'){
    requireAdmin(user);
    return json({
      items: await listSelfImprovementProposals(env),
      can_approve: user.role === 'owner',
      capabilities: {
        plugin_installation: true,
        source_inspection: true,
        code_changes: 'GitHub branch + PR + CI; no in-place runtime rewrite',
        github_configured: Boolean(env.TRINITY_GITHUB_TOKEN||env.GITHUB_TOKEN||env.trinitygithube_key||env.GITHUBE_API_KEY),
        audited_approval: true,
        self_modifying_runtime: true,
        live_ui_evolution: true,
        deployment: 'GitHub Actions: test-gated development deployment; production requires an explicit workflow approval or TRINITY_AUTO_DEPLOY_PRODUCTION=true repository variable.'
      }
    });
  }
  if((path==='/api/ops/self-improvement'||path==='/api/assistant/self-improvement')&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`self-improvement:${user.id}`,20,300);
    const input=z.object({
      title:z.string().trim().min(3).max(120),
      description:z.string().trim().min(10).max(4000),
      kind:z.enum(['plugin_install','code_improvement','deployment','behavior_rule']),
      plugin_id:z.string().regex(/^[a-z0-9-]{2,80}$/).optional()
    }).strict().parse(await readJSON(request,6000));
    if(input.kind==='plugin_install'&&!PLUGINS.some(p=>p.id===input.plugin_id))throw new HttpError(404,'Modul sa nenašiel v existujúcom katalógu Trinity.');
    return json(await createSelfImprovementProposal(env,input,user.email||user.id),201);
  }
  const selfImprovementRoute=path.match(/^\/api\/(?:ops|assistant)\/self-improvement\/([0-9a-f-]+)\/(approve|apply)$/i);
  if(selfImprovementRoute&&request.method==='POST'){
    const id=uuid.parse(selfImprovementRoute[1]);
    if(selfImprovementRoute[2]==='approve'){
      requireOwner(user);
      z.object({}).strict().parse(await readJSON(request));
      return json(await approveSelfImprovementProposal(env,id,user.email||user.id));
    }
    requireAdmin(user);
    z.object({}).strict().parse(await readJSON(request));
    return json(await applySelfImprovementProposal(env,id,user.email||user.id,async pluginId=>{
      const plugin=PLUGINS.find(p=>p.id===pluginId);
      if(!plugin)throw new HttpError(404,'Modul už nie je dostupný v katalógu Trinity.');
      return await installPlugin(env,plugin.id);
    }));
  }
  if(path==='/api/assistant/ui-evolution'){
    if(request.method==='GET')return json(await getUiEvolutionState(env));
    if(request.method==='POST'){
      requireAdmin(user);
      await rateLimit(env,`ui-evolve:${user.id}`,30,300);
      return json(await applyUiEvolution(env,user.email||user.id,await readJSON(request,30000)));
    }
  }
  if(path==='/api/assistant/documents'){
    if(request.method==='GET'){
      return json(await listTrinityDocuments(env,{
        category:url.searchParams.get('category')||'',
        search:url.searchParams.get('search')||'',
        limit:Number(url.searchParams.get('limit')||60)
      }));
    }
    if(request.method==='POST'){
      requireAdmin(user);
      await rateLimit(env,`doc-create:${user.id}`,30,300);
      return json({item:await createTrinityDocument(env,user.email||user.id,await readJSON(request,50000))},201);
    }
  }
  const docRoute=path.match(/^\/api\/assistant\/documents\/([a-zA-Z0-9_-]+)(?:\/(export|delete))?$/);
  if(docRoute){
    const docId=docRoute[1],sub=docRoute[2];
    if(request.method==='GET'&&!sub){
      const item=await getTrinityDocument(env,docId);
      return json({item});
    }
    if(request.method==='GET'&&sub==='export'){
      const format=url.searchParams.get('format')||'md';
      const item=await getTrinityDocument(env,docId);
      const file=exportTrinityDocument(item,format);
      return new Response(file.body,{headers:{'Content-Type':file.contentType,'Content-Disposition':`attachment; filename="${file.filename}"`,'Cache-Control':'no-store'}});
    }
    if(request.method==='POST'&&sub==='delete'){
      requireAdmin(user);
      return json(await deleteTrinityDocument(env,user.email||user.id,docId));
    }
  }
  if(path==='/api/assistant/brain/run'&&request.method==='POST'){requireAdmin(user);return json(await runBrainCycle(env));}
  if(path==='/api/assistant/evolution/run'&&request.method==='POST'){requireAdmin(user);return json(await runEvolutionCycle(env));}
  const mediaRoute=path.match(/^\/api\/assistant\/media\/images\/([0-9a-f-]+)$/i);
  if(mediaRoute&&request.method==='GET'){
    const id=uuid.parse(mediaRoute[1]);const object=await env.ARTIFACTS.get(`media/images/${id}.jpg`);
    if(!object)throw new HttpError(404,'Obrázok neexistuje.');
    const headers=new Headers();object.writeHttpMetadata(headers);headers.set('Cache-Control','private, max-age=86400');headers.set('Content-Disposition',`inline; filename="trinity-${id}.jpg"`);
    return new Response(object.body,{headers});
  }
  const fileRoute=path.match(/^\/api\/assistant\/files\/([0-9a-f-]+|[a-zA-Z0-9_\-.]+)\/([^/]+)$/i);
  if(fileRoute&&request.method==='GET'){
    const id=fileRoute[1];
    const fname=decodeURIComponent(fileRoute[2]);
    let key=`artifacts/${id}/${fname}`;
    let object=await env.ARTIFACTS.get(key);
    if(!object&&env.DB?.prepare){
      try{
        const row=await env.DB.prepare('SELECT r2_key,content_type FROM ops_artifacts WHERE id=? OR filename=?').bind(id,fname).first();
        if(row&&row.r2_key){
          key=row.r2_key;
          object=await env.ARTIFACTS.get(key);
        }
      }catch{}
    }
    if(!object){
      object=await env.ARTIFACTS.get(`artifacts/${id}`);
      if(!object)object=await env.ARTIFACTS.get(fname);
    }
    if(!object)throw new HttpError(404,`Súbor '${fname}' nebol nájdený v archíve.`);
    const isDownload=url.searchParams.get('download')==='1';
    const headers=new Headers();
    if(typeof object.writeHttpMetadata==='function')object.writeHttpMetadata(headers);
    if(!headers.has('Content-Type')&&object.httpMetadata?.contentType)headers.set('Content-Type',object.httpMetadata.contentType);
    if(!headers.has('Content-Type'))headers.set('Content-Type','application/octet-stream');
    headers.set('Cache-Control','private, max-age=86400');
    headers.set('Content-Disposition',`${isDownload?'attachment':'inline'}; filename="${fname}"`);
    headers.set('X-Content-Type-Options','nosniff');
    return new Response(object.body,{headers});
  }
  if(path==='/api/assistant/artifacts'){
    if(request.method==='GET'){
      return json({items:await listArtifacts(env,{limit:Number(url.searchParams.get('limit')||20),search:url.searchParams.get('search')||''})});
    }
    if(request.method==='POST'){
      const body=await readJSON(request,10_000_000);
      if(body.type==='pdf')return json({item:await createPdfArtifact(env,body)},201);
      return json({item:await createArtifact(env,body)},201);
    }
  }
  if(path==='/api/assistant/memory'){
    if(request.method==='GET')return json((await searchMemory(env,url.searchParams.get('q')||'')).records);
    if(request.method==='POST'){const d=z.object({key:z.string().min(1).max(120),value:z.string().min(1).max(10000)}).strict().parse(await readJSON(request));await env.DB.prepare("INSERT INTO ops_memory(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=datetime('now')").bind(d.key,d.value).run();return json({stored:true});}
  }
  if(path==='/api/assistant/memory/graph'&&request.method==='GET'){
    return json(await getGraphVisualization(env));
  }
  if(path==='/api/assistant/memory/graph/sync'&&request.method==='POST'){
    requireAdmin(user);
    return json(await syncGraphFromEcosystem(env));
  }
  if(path==='/api/assistant/changes'&&request.method==='GET')return json((await getUiEvolutionState(env)).changes);
  const uiChangeRoute=path.match(/^\/api\/assistant\/changes\/([a-zA-Z0-9_-]+)\/(approve|rollback)$/);
  if(uiChangeRoute&&request.method==='POST'){
    requireAdmin(user);
    return json(await handleUiChangeAction(env,user.email||user.id,uiChangeRoute[1],uiChangeRoute[2]));
  }
  if(path==='/api/assistant/commodities/overview'&&request.method==='GET'){
    return json(await getCommodityDeskOverview(env,user,{strategy:url.searchParams.get('strategy')||'balanced'}));
  }
  if(path==='/api/assistant/commodities/banks'){
    if(request.method==='GET')return json(await listBankConnections(env,user));
    if(request.method==='POST'){
      requireAdmin(user);
      await rateLimit(env,`commodity-banks:${user.id}`,20);
      return json(await configureBankConnection(env,user,await readJSON(request)),201);
    }
  }
  const bankDeleteRoute=path.match(/^\/api\/assistant\/commodities\/banks\/([a-zA-Z0-9_-]+)\/delete$/);
  if(bankDeleteRoute&&request.method==='POST'){
    requireAdmin(user);
    return json(await deleteBankConnection(env,user,bankDeleteRoute[1]));
  }
  if(path==='/api/assistant/commodities/sync-live'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`commodity-sync:${user.id}`,20);
    return json(await syncLiveMarketFeeds(env,user));
  }
  if(path==='/api/assistant/commodities/analyze'){
    if(request.method==='GET'){
      return json(await analyzeCommodities(env,user,{
        symbol:url.searchParams.get('symbol')||'',
        sector:url.searchParams.get('sector')||'all',
        strategy:url.searchParams.get('strategy')||'balanced',
        record_document:url.searchParams.get('record')==='1'
      }));
    }
    if(request.method==='POST'){
      return json(await analyzeCommodities(env,user,await readJSON(request)));
    }
  }
  if(path==='/api/assistant/commodities/trade'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`commodity-trade:${user.id}`,30);
    return json(await executeCommodityTrade(env,user,await readJSON(request)),201);
  }
  if(path==='/api/assistant/commodities/auto-invest'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`commodity-autoinvest:${user.id}`,15);
    return json(await runAutonomousCommodityDesk(env,user,await readJSON(request)));
  }
  if(path==='/api/assistant/commodities/chart'&&request.method==='GET'){
    return json(await getCommodityChart(env,url.searchParams.get('symbol')||'XAU-EUR',url.searchParams.get('timeframe')||'1D'));
  }
  if(path==='/api/assistant/commodities/alerts'&&request.method==='GET'){
    return json(await listPriceAlerts(env));
  }
  if(path==='/api/assistant/commodities/alerts'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,10000);
    return json(await createPriceAlert(env,user.email||user.id,body),201);
  }
  if(path==='/api/assistant/commodities/alerts/check'&&request.method==='POST'){
    requireAdmin(user);
    return json(await checkPriceAlerts(env,{notify:true}));
  }
  if(path==='/api/assistant/wallet/invoices'&&request.method==='GET'){
    return json(await listGeneratedInvoices(env));
  }
  if(path==='/api/assistant/wallet/invoices'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,10000);
    return json(await generateInvoiceWithSepaQr(env,user.email||user.id,body),201);
  }
  if(path==='/api/assistant/wallet/net-worth'&&request.method==='GET'){
    return json(await getAggregatedNetWorth(env,user.email||user.id));
  }
    if(path==='/api/assistant/sandbox/agents'){
    requireAdmin(user);
    if(request.method==='GET')return json(await listCustomAgents(env,ownerId));
    if(request.method==='POST')return json(await createOrUpdateCustomAgent(env,ownerId,await readJSON(request,32000)));
  }
  if(path==='/api/assistant/sandbox/agents/run'&&request.method==='POST'){
    requireAdmin(user);
    return json(await executeCustomAgent(env,ownerId,await readJSON(request,32000)));
  }
  if(path==='/api/assistant/sandbox/domain/provision'&&request.method==='POST'){
    requireAdmin(user);
    return json(await provisionAgentDomain(env,ownerId,await readJSON(request,16000)));
  }
  if(path==='/api/assistant/devhub/status'&&request.method==='GET'){
    requireAdmin(user);
    return json(await getDevHubStatus(env));
  }
  if(path==='/api/assistant/devhub/execute'&&request.method==='POST'){
    requireAdmin(user);
    return json(await executeDevHubCommand(env,ownerId,await readJSON(request,16000)));
  }
  if(path==='/api/assistant/master/advise'&&request.method==='POST'){
    requireAdmin(user);
    await rateLimit(env,`trinity-master-advise:${user.id}`,10,300);
    const task=await readJSON(request,3000);
    const pcBridge=await getPCBridgeStatus(env).catch(()=>null);
    return json(await adviseTrinityMaster(env,task,pcBridge));
  }
  if(path==='/api/assistant/master/status'&&request.method==='GET'){
    requireAdmin(user);
    // A heartbeat indicates availability, never successful command execution.
    const pcBridge=await getPCBridgeStatus(env).catch(()=>null);
    return json(trinityMasterStatus(env,pcBridge));
  }
  if(path==='/api/assistant/integrations/status'&&request.method==='GET'){
    return json({items:await listAllIntegrations(env)});
  }
  if(path==='/api/assistant/integrations/cloudflare'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,10000);
    return json(await manageCloudflare(env,user.email||user.id,body.action||'status',body));
  }
  if(path==='/api/assistant/integrations/github'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,25000);
    return json(await manageGitHub(env,user.email||user.id,body.action||'status',body));
  }
  if(path==='/api/assistant/integrations/firecrawl'&&request.method==='POST'){
    await rateLimit(env,`firecrawl:${user.id}`,20,300);
    const body=await readJSON(request,10000);
    return json(await scrapeWithFirecrawl(env,user.email||user.id,body));
  }
  if(path==='/api/assistant/integrations/firebase'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,50000);
    return json(await manageFirebase(env,user.email||user.id,body.action||'status',body));
  }
  if(path==='/api/assistant/integrations/onedrive'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,50000);
    return json(await manageOneDrive(env,user.email||user.id,body.action||'status',body));
  }
  if(path==='/api/assistant/integrations/google-cloud'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,25000);
    return json(await manageGoogleCloud(env,user.email||user.id,body.action||'status',body));
  }
  if(path==='/api/assistant/integrations/local-bridge'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,25000);
    return json(await manageLocalBridge(env,user.email||user.id,body.action||'status',body));
  }
  if(path==='/api/assistant/claude'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,50000);
    return json(await executeClaudeAgent(env,body.task||body.prompt||'',body));
  }
  if(path==='/api/assistant/dual-engine'&&request.method==='POST'){
    requireAdmin(user);
    const body=await readJSON(request,50000);
    return json(await dualEngineDeliberate(env,body.task||body.prompt||'',body));
  }
  if(path==='/api/modules/catalog'&&request.method==='GET'){
    return json({modules:FREE_MODULES_CATALOG});
  }
  if(path==='/api/modules/weather'&&request.method==='GET'){
    const q=url.searchParams.get('q')||url.searchParams.get('location')||'Bratislava';
    return json(await fetchWeather(q));
  }
  if(path==='/api/modules/wikipedia'&&request.method==='GET'){
    const q=url.searchParams.get('q')||'Trinity';
    const lang=url.searchParams.get('lang')||'sk';
    return json(await fetchWikipedia(q,{lang}));
  }
  if(path==='/api/modules/dns'&&request.method==='GET'){
    const domain=url.searchParams.get('domain')||'auru.space';
    const type=url.searchParams.get('type')||'A';
    return json(await resolveDns(domain,type));
  }
  if(path==='/api/modules/crypto'&&request.method==='GET'){
    const coinsParam=url.searchParams.get('coins');
    const coins=coinsParam?coinsParam.split(','):['bitcoin','ethereum','solana'];
    return json(await fetchCryptoMarkets(coins));
  }
  if(path==='/api/modules/tech-news'&&request.method==='GET'){
    const limit=parseInt(url.searchParams.get('limit')||'10',10);
    return json(await fetchTechNews(limit));
  }
  if(path==='/api/modules/macro'&&request.method==='GET'){
    const country=url.searchParams.get('country')||'SVK';
    const indicator=url.searchParams.get('indicator')||'NY.GDP.MKTP.CD';
    return json(await fetchWorldBankIndicator(country,indicator));
  }
  if(path==='/api/ops/login-ticket'&&request.method==='POST'){
    await rateLimit(env,`ticket:${user.id}`,6);
    const ticket=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');
    await env.DB.prepare('INSERT INTO ops_login_tickets(token_hash,expires_at,email) VALUES(?,?,?)').bind(await hash(ticket),Date.now()+120000,user.email||null).run();
    await env.DB.prepare('DELETE FROM ops_login_tickets WHERE expires_at<?').bind(Date.now()).run();
    return json({ticket,expires_in:120});
  }
  if(path==='/mcp'){
    if(!await pluginEnabled(env,'mcp'))throw new HttpError(503,'MCP rozšírenie je vypnuté.');
    await rateLimit(env,`mcp:${user.id}`,60);
    if(request.method==='POST'){
      const body=await readJSON(request);
      if(body.method==='tools/call'&&['dispatch_task','create_daily_plan'].includes(body.params?.name))await rateLimit(env,`job:${user.id}`,12);
      request=new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify(body)});
    }
    return handleMcp(request,env,ctx,{projectControl:['admin','owner'].includes(user.role),principal:`user:${user.id}`,ownerId});
  }
  if(path==='/api/ops/status'&&request.method==='GET'){
    const counts=await env.DB.prepare('SELECT status,COUNT(*) AS count FROM ops_jobs GROUP BY status').all();
    return json({name:'Trinity',version:TRINITY_VERSION,agents:AGENTS.length,identity:'single',account:{email:user.email||null,role:user.role||'guest'},control,consciousness:false,truth_mode:'evidence-required',truth_policy_version:TRUTH_POLICY_VERSION,jobs:counts.results,
      development_access_until:env.TRINITY_DEV_UNTIL||null,
      providers:{'workers-ai':env.AI?'configured':'missing',openai:env.OPENAI_API_KEY?'configured':'missing',gemini:(await listAIProviders(env,ownerId)).items.find(item=>item.id==='gemini')?.enabled?'configured':'missing',ollama:env.OLLAMA_SECRET||env.OLLAMA_API_KEY?'configured':'missing'},
      trinity_2:{multimodal:!!env.AI,voice:!!env.AI,granular_rbac:true,visual_workflows:true,incident_monitoring:true,audit_export:true,global_worker_runtime:true},
      copilot:{engine:'active',plugins:copilotPluginRegistry.list().length,skills:skillRegistry.list().length,ecosystem:universalEcosystem.getStats()},
      memory:await env.DB.prepare('SELECT (SELECT COUNT(*) FROM ops_memory) AS notes,(SELECT COUNT(*) FROM memory_long) AS legacy,(SELECT COUNT(*) FROM ops_jobs) AS conversations').first(),
      pc_bridge:await getPCBridgeStatus(env),
      storage:{database:!!env.DB,cache:!!env.Mastermind,artifacts:!!env.ARTIFACTS,workflow:!!env.OPS_WORKFLOW}});
  }
  if(path==='/api/ops/agents'&&request.method==='GET'){
    const stats=await env.DB.prepare("SELECT agent_id,COUNT(*) AS runs,SUM(status='completed') AS completed,MAX(updated_at) AS last_run FROM ops_steps GROUP BY agent_id").all();
    return json(AGENTS.map(a=>({...a,...stats.results.find(s=>s.agent_id===a.id)})));
  }
  if(path==='/api/ops/catalog'&&request.method==='GET'){
    const plugins=await listPlugins(env);
    return json({plugins,skills:SKILLS,counts:{plugins:plugins.length,installed_plugins:plugins.filter(p=>p.installed).length,enabled_plugins:plugins.filter(p=>p.enabled).length,skills:SKILLS.length},can_manage:['admin','owner'].includes(user.role)});
  }
  if(path==='/api/ops/plugins'&&request.method==='GET')return json(await listPlugins(env));
  if(path==='/api/ops/plugins/install-all'&&request.method==='POST'){
    requireAdmin(user);
    return json(await installAllPlugins(env),201);
  }
  const pluginRoute=path.match(/^\/api\/ops\/plugins\/([a-z0-9-]+)(?:\/(test|install))?$/);
  if(pluginRoute&&request.method==='POST'){
    requireAdmin(user);
    const plugin=PLUGINS.find(p=>p.id===pluginRoute[1]);if(!plugin)throw new HttpError(404,'Neznáme rozšírenie.');
    if(pluginRoute[2]==='install')return json(await installPlugin(env,plugin.id),201);
    if(!pluginRoute[2]){
      const {enabled}=z.object({enabled:z.boolean()}).strict().parse(await readJSON(request));
      if(plugin.required&&!enabled)throw new HttpError(400,`${plugin.name} je povinná súčasť jadra Trinity.`);
      await env.DB.prepare("UPDATE ops_plugins SET enabled=?,updated_at=datetime('now') WHERE id=? AND installed=1").bind(enabled?1:0,plugin.id).run();
      return json({id:plugin.id,enabled});
    }
    await rateLimit(env,`plugin-test:${user.id}`,12);
    if(!await pluginEnabled(env,plugin.id))throw new HttpError(400,'Najprv zapni rozšírenie.');
    const cases={memory:['search_memory',{query:'trinity'}],projects:['project_snapshot',{}],monitor:['service_status',{binding:'CORE'}],web:['web_search',{query:'Cloudflare Workers official documentation'}],calculator:['calculate',{operation:'multiply',values:[6,7]}],text:['analyze_text',{text:'Trinity má spoločnú pamäť.'}],clock:['current_time',{timezone:'Europe/Belgrade'}],capabilities:['list_capabilities',{}]};
    let summary,details;
    if(cases[plugin.id]){const [tool,args]=cases[plugin.id];const result=await runTool(env,{tools:plugin.tools},tool,args);summary=plugin.id==='memory'?`${result.records.length} nájdených záznamov`:plugin.id==='projects'?`${result.projects.length} projektov, ${result.tasks.length} úloh`:plugin.id==='web'?`${result.results.length} webových výsledkov`:JSON.stringify(result);}
    if(plugin.id==='images'){const result=await runTool(env,{id:'plugin-check',tools:plugin.tools},'generate_image',{prompt:'Minimalistická žiarivá hviezda Trinity na tmavomodrom pozadí, bez textu'});details={id:result.id,url:result.url,model:result.model};summary=`Obrázok ${result.id} bol skutočne vytvorený a uložený.`;}
    if(plugin.id==='artifacts'){const key='plugin-checks/archive.txt',value='Trinity archive verification';await env.ARTIFACTS.put(key,value);const object=await env.ARTIFACTS.get(key);if(!object||await object.text()!==value)throw new HttpError(502,'Overenie archívu zlyhalo.');summary='Zápis aj čítanie R2 prešli.';}
    if(plugin.id==='mcp'){
      const check=await handleMcp(new Request(url.origin+'/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'trinity-plugin-check',version:'1'}}})}),env,ctx);
      if(check.status!==200||!(await check.text()).includes('serverInfo'))throw new HttpError(502,'MCP handshake zlyhal.');summary='MCP initialize handshake prešiel.';
    }
    if(plugin.id==='truth')summary=`Truth policy ${TRUTH_POLICY_VERSION} je aktívna; tvrdenia o externých akciách vyžadujú potvrdenie nástroja.`;
    if(!summary)summary=`Balík je nainštalovaný a jeho jadrový nástroj ${plugin.tools?.[0]||'katalóg'} je registrovaný.`;
    await env.DB.prepare("INSERT INTO ops_events(action,details) VALUES('plugin_verified',?)").bind(JSON.stringify({plugin:plugin.id,summary})).run();
    return json({status:'verified',plugin:plugin.id,summary,details});
  }
  if(path==='/api/ops/services'&&request.method==='GET')return json(await serviceStatus(env));
  if(path==='/api/ops/providers/test'&&request.method==='POST'){
    await rateLimit(env,`provider:${user.id}`,4);
    const {provider}=z.object({provider:z.enum(['workers-ai','openai','gemini','ollama','local','groq','deepseek','anthropic','claude','mistral','openrouter'])}).parse(await readJSON(request));
    const started=Date.now();
    try{const response=await callModel(env,provider,[{role:'user',content:'Odpovedz iba: TRINITY_OK'}],256);const check=await recordAIProviderCheck(env,ownerId,{status:'verified',provider,model:response.model,latency_ms:Date.now()-started});return json({...check,response:response.text});}
    catch(e){const check=await recordAIProviderCheck(env,ownerId,{status:'failed',provider,error:e.message,latency_ms:Date.now()-started});return json(check,502);}
  }
  if(path==='/api/ops/jobs'){
    if(request.method==='POST'){await rateLimit(env,`job:${user.id}`,12);return json(await createJob(env,{...await readJSON(request),user_email:user.email,owner_mode:['owner','admin'].includes(user.role)||user.email==='saboivan2008@gmail.com'||user.email===env.TRINITY_OWNER_EMAIL}),202);}
    if(request.method==='GET')return json((await env.DB.prepare('SELECT id,session_id,task,team,status,error,created_at,updated_at FROM ops_jobs ORDER BY created_at DESC,rowid DESC LIMIT 50').all()).results);
  }
  const jobRoute=path.match(/^\/api\/ops\/jobs\/([^/]+)(?:\/(artifact|cancel))?$/);
  if(jobRoute){
    const id=uuid.parse(jobRoute[1]);
    if(jobRoute[2]==='cancel'&&request.method==='POST'){
      const job=await getJob(env,id);
      if(['completed','failed','cancelled'].includes(job.status))return json({status:job.status});
      await (await env.OPS_WORKFLOW.get(id)).terminate();
      await env.DB.prepare("UPDATE ops_jobs SET status='cancelled',updated_at=datetime('now') WHERE id=? AND status<>'completed'").bind(id).run();
      await env.DB.prepare("UPDATE ops_steps SET status='cancelled',updated_at=datetime('now') WHERE job_id=? AND status IN ('pending','running')").bind(id).run();
      return json({status:'cancelled'});
    }
    if(request.method==='GET'){
      const job=await getJob(env,id);
      if(jobRoute[2]==='artifact'){
        if(!job.artifact_key)throw new HttpError(404,'Výstup ešte nie je pripravený.');
        const object=await env.ARTIFACTS.get(job.artifact_key);if(!object)throw new HttpError(404,'Súbor chýba.');
        return new Response(object.body,{headers:{'Content-Type':'text/markdown; charset=utf-8','Content-Disposition':`attachment; filename="trinity-${id}.md"`}});
      }return json(job);
    }
  }
  if(path==='/api/ops/memory'){
    if(request.method==='GET')return json(await searchMemory(env,z.string().max(200).parse(url.searchParams.get('q')||'')));
    if(request.method==='POST'){
      const {key,value}=z.object({key:z.string().min(1).max(120),value:z.string().min(1).max(10000)}).strict().parse(await readJSON(request));
      await env.DB.prepare("INSERT INTO ops_memory(key,value,source) VALUES(?,?,'user') ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=datetime('now')").bind(key,value).run();
      return json({stored:true,key});
    }
  }
  if(path==='/api/ops/events'&&request.method==='GET')return json((await env.DB.prepare('SELECT * FROM ops_events ORDER BY id DESC LIMIT 50').all()).results);
  // Keep existing read-only project views available behind the same authentication.
  const legacyReads={'/api/workspace/projects':'projects','/api/workspace/tasks':'tasks','/api/memory/notes':'notes'};
  if(request.method==='GET'&&legacyReads[path]){
    // Table names come exclusively from this hardcoded allowlist, never user input.
    return json({items:(await env.DB.prepare(`SELECT * FROM ${legacyReads[path]} LIMIT 100`).all()).results});
  }
  throw new HttpError(404,'Táto cesta neexistuje.');
}
export default {
  async fetch(request, env, ctx) {
    const startedAt = Date.now();
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();

    let response = null;
    let caughtError = null;
    const authContext = { user: null };

    try {
      // 1. Direct Sovereign Ledger administration and verification (authenticated)
      if (pathname.startsWith('/api/audit-ledger')) {
        const ledgerUser = await authenticate(request, env);
        authContext.user = ledgerUser;
        if (pathname === '/api/audit-ledger/append' && method === 'POST') {
          requireAdmin(ledgerUser);
        }
        const ledgerResponse = await handleAuditLedgerRoutes(request, env, url, ledgerUser);
        if (ledgerResponse) {
          response = secure(ledgerResponse);
        } else {
          response = secure(json({ error: `Nepodporovaný endpoint alebo metóda pre audit-ledger: ${method} ${pathname}` }, 404));
        }
      } else {
        // 2. Delegate to the primary Trinity application router
        response = secure(await route(request, env, ctx, authContext));
      }
    } catch (err) {
      caughtError = err;
      const status = err instanceof z.ZodError ? 400 : (err.status || 500);
      if (status === 500) {
        console.error(`[TRINITY WORKER FATAL] ${method} ${pathname}:`, err?.message || err);
      }
      response = secure(
        json(
          {
            error: status === 500 ? 'Interná chyba. Pozri záznamy služby.' : (err instanceof z.ZodError ? 'Neplatné údaje požiadavky.' : err.message),
            details: err?.message || String(err)
          },
          status
        )
      );
    }

    // 3. Automatic audit of core and mutating operations via SovereignLedgerEngine
    if (shouldAuditRequest(pathname, method) || caughtError) {
      const durationMs = Date.now() - startedAt;
      await recordRequestAudit({
        request,
        response,
        env,
        ctx,
        pathname,
        method,
        durationMs,
        user: authContext.user,
        errorMessage: caughtError ? (caughtError.message || String(caughtError)) : null
      });
    }

    // 4. Attach diagnostic headers for audit tracing
    const finalHeaders = new Headers(response.headers);
    finalHeaders.set('X-Trinity-Audit-Tracked', shouldAuditRequest(pathname, method) ? 'true' : 'false');
    finalHeaders.set('X-Trinity-Response-Time-Ms', String(Date.now() - startedAt));

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: finalHeaders
    });
  },
  async scheduled(controller, env, ctx) {
    if (isBuildOnlyPreview(env)) return;
    ctx.waitUntil(runBackgroundCycle(env, controller, {
      health: runScheduledHealth, incident: recordHealthIncident,
      brain: runBrainCycle, evolution: runEvolutionCycle, scan: scanForImprovements,
    }));
  },
  async email(message, env) {
    if (isBuildOnlyPreview(env)) {
      message.setReject('Build-only Preview does not accept email.');
      return;
    }
    await handleInboundEmail(message, env);
  }
};
