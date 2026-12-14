import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

export function analyzeWorkerSnapshot(s) {
  const workers=new Map(), incoming=new Map();
  for(const w of s.workerSettings){
    if(workers.has(w.name))throw Error('Duplicate Worker: '+w.name);
    workers.set(w.name,w);incoming.set(w.name,new Set());
  }
  const bound=new Set(s.customDomains.map(x=>x.service));
  for (const zone of s.zoneRoutes??[]) for(const [,script] of zone.routes??[]) if(script) bound.add(script);
  let edgeCount=0; const missing=[];
  for(const w of workers.values())for(const [binding,target] of w.deps??[]){
    edgeCount++;
    if(workers.has(target))incoming.get(target).add(w.name);
    else missing.push({source:w.name,binding,target});
  }
  const metadataComplete=[...workers.values()].every(w=>w.ok===true);
  const domainRoutesKnown=(s.zoneRoutes??[]).length>0&&(s.zoneRoutes??[]).every(z=>z.visible===true&&Array.isArray(z.routes));
  const candidates=[];
  if(metadataComplete&&domainRoutesKnown)for(const [name,from] of incoming)if(!from.size&&!bound.has(name)){
    const c=(s.candidateIngress??[]).find(x=>x.name===name);
    candidates.push({name,cronCount:c?.cronCount??null,workersDev:c?.workersDev??null,preview:c?.preview??null,externalUse:'unknown',deleteAllowed:false});
  }
  const root=workers.get('trinity');const aliases=new Map();
  for(const [binding,target,environment,entrypoint] of root?.deps??[]){
    const k=JSON.stringify([target,environment,entrypoint]); aliases.set(k,[...(aliases.get(k)??[]),binding]);
  }
  return {metadataComplete,domainRoutesKnown,workerCount:workers.size,edgeCount,missing,rootBindings:root?.deps?.length??0,
    aliases:[...aliases.entries()].filter(([,v])=>v.length>1).map(([k,b])=>({target:JSON.parse(k)[0],bindings:b})),candidates};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if(process.argv.length!==3){console.error('Usage: node audit-worker-graph.mjs <sanitized-worker-snapshot.json>');process.exit(2);}
  console.log(JSON.stringify(analyzeWorkerSnapshot(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2));
}
