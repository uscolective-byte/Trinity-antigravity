import { service,json,Fault,only,needID,boundedJSON,call } from './shared.js';
export default service('hustle-os',async(req,env,url)=>{
 if(req.method==='GET'&&url.pathname==='/catalog')return json(await call(env.LEDGER,'/catalog'));
 if(req.method==='GET'&&url.pathname==='/job')return json(await call(env.LEDGER,'/job?job='+needID(url.searchParams.get('job'))));
 if(req.method!=='POST')return json({ok:false},404);
 if(url.pathname==='/jobs/product'||url.pathname==='/jobs/email'){
   const b=await boundedJSON(req);only(b,['job','product']);return json(await call(
     url.pathname.endsWith('/product')?env.PRODUCT:env.COMMS,'/draft',{job:needID(b.job),product:needID(b.product)}));
 }
 if(url.pathname==='/jobs/search'||url.pathname==='/jobs/pilot'){
   const b=await boundedJSON(req);only(b,['job','category','latitude','longitude','radiusMeters']);const job=needID(b.job);
   if(url.pathname.endsWith('/pilot')&&b.category!=='automotive')throw new Fault(400,'The current pilot is limited to auto services.');
   const scout=await call(env.HUSTLE,'/discover',{category:b.category,latitude:b.latitude,
     longitude:b.longitude,radiusMeters:b.radiusMeters,includeDetails:false},'hustle.internal',18000);
   if(scout.ok!==true||!Array.isArray(scout.businesses)||scout.businesses.length>25)throw new Fault(503,'Scout returned invalid evidence.');
   const r=await call(env.LEDGER,'/record',{job,kind:'scout.completed',ref:null,units:scout.businesses.length});
   if(r.saved!==true)throw new Fault(503,'Scout result was not recorded.');
   const discovery={count:scout.businesses.length,source:scout.provider,evidence:scout.evidence};
   if(url.pathname.endsWith('/search'))return json({ok:true,job,...discovery});
   const product=await call(env.PRODUCT,'/draft',{job,product:'local-landing'});
   const comms=await call(env.COMMS,'/draft',{job,product:'local-landing'});
   if(product.recorded!==true||comms.recorded!==true||comms.artifact?.sent!==false||comms.artifact?.dispatch_enabled!==false){
     throw new Fault(503,'Pilot completion could not be verified.');
   }
   const audit=await call(env.LEDGER,'/job?job='+job);
   if(!['scout.completed','product.drafted','comms.drafted'].every(kind=>audit.events?.some(e=>e.kind===kind))){
     throw new Fault(503,'Pilot receipt is incomplete.');
   }
   return json({ok:true,job,discovery,product:product.artifact,communications:comms.artifact,events:audit.events});
 }
 return json({ok:false},404);
});
