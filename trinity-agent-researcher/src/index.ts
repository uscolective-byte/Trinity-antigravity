const worker = 'trinity-agent-researcher';

async function search(query: string, language: 'sk' | 'en') {
  const url = new URL('https://' + language + '.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({
    action:'query', format:'json', formatversion:'2', generator:'search',
    gsrsearch:query, gsrlimit:'3', gsrnamespace:'0', prop:'extracts',
    exintro:'1', explaintext:'1', exchars:'450', exlimit:'3',
  }).toString();
  const response = await fetch(url, {
    headers:{'User-Agent':'TrinityResearch/1.0 (https://auru.space)'},
    redirect:'error', signal:AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('source unavailable');
  const data = await response.json() as {error?:unknown;query?:{pages?:unknown[]};batchcomplete?:boolean};
  if (data.error || (!data.batchcomplete && !data.query)) throw new Error('invalid source');
  return (data.query?.pages ?? []).slice(0,3).flatMap(page => {
    const p = page as {pageid:number;title:string;extract:string};
    if (!Number.isSafeInteger(p?.pageid) || p.pageid < 1 || typeof p.title !== 'string'
      || typeof p.extract !== 'string' || !p.extract.trim()) return [];
    return [{title:p.title.slice(0,160), excerpt:p.extract.trim().slice(0,450),
      url:url.origin + '/?curid=' + p.pageid}];
  });
}

export default {
  async fetch(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (req.method === 'GET' && path === '/health') return Response.json({ok:true,service:worker,status:'serving'});
    if (path !== '/research' && path !== '/') return Response.json({error:'not-found'},{status:404});
    if (req.method !== 'POST') return Response.json({error:'post-required'},{status:405});
    const body = await req.json().catch(()=>null) as {query?:unknown;topic?:unknown}|null;
    const topic = body?.query ?? body?.topic;
    if (typeof topic !== 'string' || !topic.trim() || topic.length > 200) {
      return Response.json({error:'invalid-topic'},{status:400});
    }
    try {
      let sources = await search(topic.trim(),'sk');
      if (!sources.length) sources = await search(topic.trim(),'en');
      const summary = sources.map(s => s.title + '\n' + s.excerpt + '\n' + s.url).join('\n\n');
      return Response.json({worker,status:sources.length ? 'sources-found' : 'no-results',
        sources,summary, retrievedAt:new Date().toISOString()});
    } catch {
      return Response.json({worker,error:'source-unavailable'},{status:502});
    }
  },
};
