/** Pure offline selection guard: never calls a model or tools.
 * Registry, approvedContext and entitlement proof must come from private,
 * independently verified, server-only policy/ledger; never from request JSON.
 */
const FREE=new Set(['FREE_ALLOCATION_ELIGIBLE','FREE_ELIGIBLE_PROJECT_UNVERIFIED']);
const textModel='text';
const reject=reason=>({status:'BLOCKED',reason,provider_called:false});
export function authorize(config, request, context, entitlement, now=Date.now()){
  if(request?.agent==='basterix') return reject('HUMAN_AUTHORITY_ONLY');
  if(config?.active!==true||config?.all_routes_blocked!==false||config?.policy?.all_model_calls_authorized!==true)
    return reject('CONFIG_INACTIVE');
  const role=config.roles?.[request?.agent];
  const model=config.models?.[request?.modelKey];
  if(!role||!model||!role.requested.includes(request.modelKey)&&!role.pilot_candidate.includes(request.modelKey))
    return reject('ROLE_ROUTE_NOT_AUTHORIZED');
  if(model.enabled!==true||model.current_entitlement_verified!==true||!model.api_slug||
    !FREE.has(model.cost_policy)||model.public_free_allocation_eligible!==true)
    return reject('MODEL_OR_ZERO_COST_ENTITLEMENT_UNVERIFIED');
  if(model.modality!==request.modality||request.modality!==context?.modality)
    return reject('MODALITY_MISMATCH');
  if(context.verified!==true||context.account!==config.account||context.agent!==request.agent||
    context.dataClass!==request.dataClass||context.grounding!==request.grounding||
    context.modelKey!==request.modelKey||context.level1GatePassed!==true)
    return reject('UNVERIFIED_OR_MISMATCHED_SERVER_CONTEXT');
  if(request.dataClass!=='PUBLIC'||request.grounding!==false)
    return reject('ONLY_PUBLIC_NON_GROUNDED_PILOT');
  if(entitlement?.verified!==true||entitlement.account!==config.account||entitlement.provider!==model.provider||
    entitlement.model!==model.api_slug||entitlement.noAdditionalCharge!==true||
    entitlement.providerHardStop!==true||entitlement.noOverage!==true||entitlement.atomicReservationVerified!==true||
    typeof entitlement.reservationId!=='string'||!entitlement.reservationId||
    !Number.isSafeInteger(entitlement.validUntilMs)||entitlement.validUntilMs<=now)
    return reject('ENTITLEMENT_NOT_PROVEN');
  // Return plan metadata only. No model invocation, credentials or retry.
  return {status:'PLAN_ONLY',provider:model.provider,model:model.api_slug,provider_called:false,automatic_fallback:false,retry_on_429:false};
}
