import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.ts';
const ask=query=>worker.fetch(new Request('https://trinity.internal/research',{method:'POST',body:JSON.stringify({query})}));

test('only fixed Wikipedia hosts, fallback on empty results and citation by page id',async t=>{
  const hosts=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    hosts.push(url.host);
    assert.equal(options.redirect,'error');
    assert.equal(url.searchParams.get('gsrsearch'),'https://example.test');
    return Response.json(hosts.length===1 ? {batchcomplete:true} :
      {query:{pages:[{pageid:123,title:'Example',extract:'Test text'}]}});
  });
  const result=await (await ask('https://example.test')).json();
  assert.deepEqual(hosts,['sk.wikipedia.org','en.wikipedia.org']);
  assert.equal(result.sources[0].url,'https://en.wikipedia.org/?curid=123');
});

test('invalid input and unavailable sources never return success',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}));
  assert.equal((await ask(' ')).status,400);
  assert.equal((await ask('a'.repeat(201))).status,400);
  assert.equal(fetch.mock.callCount(),0);
  assert.equal((await ask('Bratislava')).status,502);
});
