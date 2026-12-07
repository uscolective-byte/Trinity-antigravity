import { service,json,Fault,only,needID,boundedJSON,call } from './shared.js';
const prototypes={
 'local-landing':{head:'Objednajte sa do autoservisu',sections:['Služby a orientačný rozsah','Otváracie hodiny a kontakt','Žiadosť o termín, nie potvrdená rezervácia'],fields:['meno','kontakt','popis dopytu'],publishing:'not_published'},
 'web-check':{head:'Kontrolný zoznam webu',sections:['Mobilné rozloženie','Kontaktné údaje','Prístupnosť a výkon'],publishing:'not_published'},
 'inquiry-inbox':{head:'Prehľad dopytov',sections:['Nový dopyt','Pripravená odpoveď','Odpoveď schválená človekom'],publishing:'not_published'}
};
export default service('product',async(req,env,url)=>{
 if(req.method!=='POST'||url.pathname!=='/draft')return json({ok:false},404);
 const b=await boundedJSON(req);only(b,['job','product']); const job=needID(b.job),id=needID(b.product);
 const catalog=await call(env.LEDGER,'/catalog');const offer=catalog.products.find(x=>x.id===id);
 if(!offer||!Object.hasOwn(prototypes,id))throw new Fault(404,'Product not found.');
 const artifact={status:'draft',offer,prototype:prototypes[id]};
 const r=await call(env.LEDGER,'/record',{job,kind:'product.drafted',ref:id,units:1,artifact});
 if(r.saved!==true)throw new Fault(503,'Product draft was not recorded.');
 return json({ok:true,artifact,recorded:r.saved});
});
