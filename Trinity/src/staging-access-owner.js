export async function resolveStagingAccessOwner(request,env,ctx){
  if(env.TRINITY_ENV!=='staging'||new URL(request.url).origin!=='https://auru.dev'||
     !env.TRINITY_STAGING_ACCESS_AUD||!env.TRINITY_STAGING_ACCESS_OWNER||
     ctx?.access?.aud!==env.TRINITY_STAGING_ACCESS_AUD) return null;
  try {
    const identity=await ctx.access.getIdentity();
    const email=typeof identity?.email==='string'?identity.email.trim().toLowerCase():null;
    if(email!==env.TRINITY_STAGING_ACCESS_OWNER) return null;
    return {id:'staging-access-owner',email,role:'owner',owner:true};
  } catch { return null; }
}
