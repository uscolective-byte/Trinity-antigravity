import { service, json, Fault, only, needID, boundedJSON } from './shared.js';
const kinds=['scout.completed','product.drafted','comms.drafted'];
export default service('ledger',async (req,env,url)=>{
 const db=env.LEDGER_DB;
 if(req.method==='GET'&&url.pathname==='/catalog'){
   const q=await db.prepare("SELECT id,title,outcome,deliverables,status FROM hustle_products WHERE status != 'retired' ORDER BY id LIMIT 20").all();
   return json({ok:true,products:q.results.map(p=>({...p,deliverables:JSON.parse(p.deliverables)}))});
 }
 if(req.method==='GET'&&url.pathname==='/job'){
   const job=needID(url.searchParams.get('job'));
   const q=await db.prepare('SELECT kind,ref,units,at FROM hustle_events WHERE job_id = ? ORDER BY at,id LIMIT 30').bind(job).all();
   return json({ok:true,job,events:q.results});
 }
 if(req.method==='POST'&&url.pathname==='/record'){
   const b=await boundedJSON(req);
   only(b,['job','kind','ref','units','artifact']); const job=needID(b.job);
   if(!kinds.includes(b.kind)||!Number.isInteger(b.units)||b.units<0||b.units>100)throw new Fault(400,'Invalid event.');
   const ref=b.ref===null?null:needID(b.ref), at=new Date().toISOString(), eventId=job+':'+b.kind;
   const productEvent=b.kind!=='scout.completed';
   if(productEvent&&(!ref||!b.artifact||typeof b.artifact!=='object'||Array.isArray(b.artifact)))throw new Fault(400,'Draft data required.');
   if(!productEvent&&(ref!==null||b.artifact!==undefined))throw new Fault(400,'Unexpected Scout data.');
   const prior=await db.prepare('SELECT ref,units FROM hustle_events WHERE id=?').bind(eventId).first();
   if(prior&&(prior.ref!==ref||prior.units!==b.units))throw new Fault(409,'Job reference reused with different data.');
   if(productEvent) {
     const kind=b.kind==='product.drafted'?'product':'email', data=JSON.stringify(b.artifact);
     if(data.length>9000)throw new Fault(413,'Draft too large.');
     const q=await db.batch([
       db.prepare('INSERT OR IGNORE INTO hustle_artifacts(id,job_id,kind,product_id,content,at) VALUES (?,?,?,?,?,?)').bind(eventId,job,kind,ref,data,at),
       db.prepare('INSERT OR IGNORE INTO hustle_events(id,job_id,kind,ref,units,at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM hustle_artifacts WHERE id=? AND product_id=? AND content=?)').bind(eventId,job,b.kind,ref,b.units,at,eventId,ref,data)
     ]);
     if(q.some(r=>!r.success))throw new Fault(503,'Could not save draft and event.');
     const saved=await db.prepare('SELECT product_id,content FROM hustle_artifacts WHERE id=?').bind(eventId).first();
     if(!saved||saved.product_id!==ref||saved.content!==data)throw new Fault(409,'Job reference reused with a different draft.');
   } else {
     await db.prepare('INSERT OR IGNORE INTO hustle_events(id,job_id,kind,ref,units,at) VALUES (?,?,?,?,?,?)').bind(eventId,job,b.kind,ref,b.units,at).run();
   }
   const saved=await db.prepare('SELECT kind,ref,units,at FROM hustle_events WHERE id=?').bind(eventId).first();
   if(!saved||saved.ref!==ref||saved.units!==b.units)throw new Fault(409,'Event not confirmed.');
   return json({ok:true,saved:true,event:saved});
 }
 return json({ok:false},404);
});
