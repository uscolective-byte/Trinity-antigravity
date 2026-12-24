import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {serveProductionWorkspace} from '../src/main-core-routing.mjs';
import workspace from '../src/index.rebuild.js';
import {research} from '../src/owner-tools.mjs';
import targets from '../src/service-targets.json' with {type:'json'};

test('service catalog follows the canonical Worker configuration',()=>{
  const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url)));
  assert.equal(Object.keys(targets).length,config.services.length);
  assert.deepEqual(targets,Object.fromEntries(config.services.map(s=>[s.binding,s.service])));
});

for (const unified of ['true','false']) {
  test('owner tools via workspace, unified='+unified,async()=>{
    let calls=0;
    const env={TRINITY_MAIN_CHAT_DIRECT:'true',TRINITY_UNIFIED_CORE:unified,
      ACCESS_OWNER_EMAIL:'owner@example.test',ACCESS_AUDIENCE:'test',
      RESEARCHER_SERVICE:{async fetch(url,options) {
        calls++;
        assert.equal(url,'https://trinity.internal/research');
        assert.deepEqual(JSON.parse(options.body),{query:'Bratislava'});
        return Response.json({status:'sources-found',sources:[{title:'Bratislava',excerpt:'fixture',
          url:'https://sk.wikipedia.org/?curid=702'}]});
      }}};
    const owner={access:{aud:'test',getIdentity:async()=>({email:'owner@example.test'})}};
    const chat=(message,ctx=owner)=>serveProductionWorkspace(new Request('https://auru.space/api/workspace/chat',{
      method:'POST',headers:{origin:'https://auru.space','content-type':'application/json'},
      body:JSON.stringify({message})}),env,ctx,workspace);
    assert.equal((await chat('/research Bratislava',{})).status,403);
    const status=await (await chat('/system RESEARCHER_SERVICE')).json();
    assert.match(status.text,/trinity-agent-researcher/);
    assert.match(status.text,/neviem overiť/);
    assert.equal(calls,0);
    const reply=await (await chat('/výskum Bratislava')).json();
    assert.match(reply.text,/curid=702/);
    assert.deepEqual(reply.actionReceipts,[]);
    assert.equal(calls,1);
  });
}

test('reject unsupported success, invalid sources and service failures',async()=>{
  for (const result of [{status:'SUCCESS'}, {status:'sources-found',sources:[{url:'https://invalid.test'}]}]) {
    assert.match(await research({fetch:async()=>Response.json(result)},'test'),/neviem doložiť/);
  }
  assert.match(await research({fetch:async()=>{throw Error('private');}},'test'),/neviem doložiť/);
});
