import { service,json,Fault,only,needID,boundedJSON,call } from './shared.js';
export default service('comms',async(req,env,url)=>{
 if(req.method!=='POST'||url.pathname!=='/draft')return json({ok:false},404);
 const b=await boundedJSON(req);only(b,['job','product']);const job=needID(b.job), id=needID(b.product);
 const catalog=await call(env.LEDGER,'/catalog');const offer=catalog.products.find(x=>x.id===id);
 if(!offer)throw new Fault(404,'Product not found.');
 const artifact={channel:'email',subject:'Ukážka služby: '+offer.title,
  body:'Dobrý deň, pripravujem službu „'+offer.title+'“. Cieľ: '+offer.outcome+' Ak vás to zaujíma, rád vám pošlem krátku ukážku. S pozdravom, Ivan Sabo',
  approval:'required',consent:'unverified',sent:false,dispatch_enabled:false};
 const result=await call(env.LEDGER,'/record',{job,kind:'comms.drafted',ref:id,units:1,artifact});
 if(result.saved!==true)throw new Fault(503,'Email draft was not recorded.');
 return json({ok:true,artifact,recorded:result.saved});
});
