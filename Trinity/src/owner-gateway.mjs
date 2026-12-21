import {verifyRebuildAccess} from './rebuild-access.js';

const meta = '/api/assistant/connectors/meta';
const pages = new Set(['/connect/meta','/meta-connect.js',meta+'/callback']);
const login = new Set(['/auth/google/start','/auth/google/callback','/api/auth/google/start','/api/auth/google/callback']);
const routes = new Map([['/api/agent-os','GET'],['/api/agent-os/think','POST'],[meta,'GET'], ...['start','verify','complete'].map(op=>[meta+'/'+op,'POST'])]);
const fail = (status,error) => Response.json({error},{status,headers:{'cache-control':'no-store'}});

export function loginPrompt(request,response) {
  const url = new URL(request.url);
  if (request.method!=='GET'||url.origin!=='https://auru.space'||url.pathname!=='/'||
      ![401,403].includes(response?.status)||!request.headers.get('accept')?.includes('text/html')) return response;
  return new Response('<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Trinity</title><main><h1>Prihlásenie vlastníka</h1><p>Najprv over prístup cez Cloudflare Access.</p><a href="/auth/google/start">Prihlásiť sa do Trinity</a></main></html>',
    {status:response.status,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'}});
}

export async function ownerGateway(request,env,ctx,legacy,authenticate,isOwner,verify=verifyRebuildAccess) {
  const url=new URL(request.url), path=url.pathname;
  if(url.hostname!=='auru.space'||!(pages.has(path)||login.has(path)||routes.has(path)))return null;
  if(url.origin!=='https://auru.space')return fail(403,'https-required');
  if(request.method!==(routes.get(path)??'GET'))return fail(405,'method-not-allowed');
  // The static OAuth shell contains no account data. Never forward a broad API prefix.
  if(pages.has(path))return legacy.fetch(request,env,ctx);
  if(routes.has(path)&&!request.headers.get('cookie')&&request.method==='GET')return fail(401,'owner-session-required');
  let edge='';
  try {
    if(!env.ACCESS_OWNER_EMAIL?.trim()||!await verify(request,env,ctx,undefined,(_,email)=>{edge=email?.trim().toLowerCase()})||
       !edge||!isOwner(env,edge))return fail(403,'access-required');
  }catch{return fail(403,'access-required')}
  if(login.has(path))return legacy.fetch(request,env,ctx);
  if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return fail(403,'origin-required');
  try {
    const cookie=request.headers.get('cookie')??'';
    if(!cookie)return fail(401,'owner-session-required');
    const user=await authenticate(new Request(request.url,{headers:{cookie}}),env);
    if(user?.role!=='owner'||user.email?.trim().toLowerCase()!==edge)return fail(403,'owner-mismatch');
  }catch{return fail(401,'owner-session-required')}
  const headers=new Headers(request.headers);
  headers.delete('authorization');
  headers.delete('x-trinity-token');
  return legacy.fetch(new Request(request,{headers}),env,ctx);
}
