import test from 'node:test';
import assert from 'node:assert/strict';
import portal from '../src/index.rebuild.js';
import draft from '../src/rebuild-hustle-draft.mjs';

const origin = 'https://auru.dev';
const stageUrl = origin + '/trinity-rebuild/learn/hustle?exercise=miniweb';
const ctx = { access: { aud: 'stage-test' } };
const env = {REBUILD_MODE:'access-training', ACCESS_AUDIENCE:'stage-test'};
const exercise = (bindings = {}, context = ctx) =>
  portal.fetch(new Request(stageUrl), {...env, ...bindings}, context);

test('authenticated staging exercise uses one fixed service request', async () => {
  const result = await exercise({HUSTLE_TRAINING_DRAFT:{fetch: (req) => {
    assert.equal(req.url, 'https://hustle-draft.internal/internal/training/miniweb');
    assert.equal(req.method, 'GET');
    assert.equal(req.headers.has('cookie'), false);
    return draft.fetch(req);
  }}});
  assert.equal(result.status, 200);
  const html = await result.text();
  assert.match(html, /Meno, Telefón, Druh opravy/);
  assert.match(html, /Utorok, Štvrtok/);
  assert.match(html, /Nič nebolo odoslané/);
});

test('missing Access, missing service and fake action receipts fail closed', async () => {
  const never = {fetch: () => assert.fail('Unexpected service call')};
  assert.equal((await exercise({HUSTLE_TRAINING_DRAFT:never}, {})).status,403);
  assert.equal((await exercise()).status,503);
  const data = await (await draft.fetch(new Request('https://internal/internal/training/miniweb'))).json();
  const fake = {fetch: async () => Response.json({...data,actionReceipts:[{sent:true}]})};
  assert.equal((await exercise({HUSTLE_TRAINING_DRAFT:fake})).status,503);
});

test('specialist has no public chat, payment, outbound or mutation endpoint', async () => {
  for (const [path,method] of [['/','GET'],['/send','POST'],['/payment','POST'],
    ['/internal/training/miniweb','POST'],['/internal/training/miniweb?send=1','GET']]) {
    const r = await draft.fetch(new Request('https://internal' + path,{method}));
    assert.equal(r.status,404);
  }
  const prod = {REBUILD_MODE:'access-portal',ACCESS_AUDIENCE:'prod-test',ACCESS_OWNER_EMAIL:'owner@example.test',
    HUSTLE_TRAINING_DRAFT:{fetch: () => assert.fail('Unexpected service call')}};
  const r = await portal.fetch(new Request('https://auru.space/learn/hustle?exercise=miniweb'),prod,
    {access:{aud:'prod-test', getIdentity:async()=>({email:'owner@example.test'})}});
  assert.equal(r.status,200);
  assert.doesNotMatch(await r.text(),/cvičný návrh miniwebu/);
});

const customUrl = origin + '/trinity-rebuild/learn/hustle?proposal=custom';
const customBody = {project:'Čistý Rez',deliverables:'Jednostránkový web\nPrehľad služieb <test>',fields:'Meno\nTelefón',availability:'Iba streda'};
const customPost = (params = new URLSearchParams(customBody), extra = {}, binding = draft, context = ctx) =>
  portal.fetch(new Request(customUrl,{method:'POST',headers:{origin,...extra},body:params}),
    {...env,HUSTLE_TRAINING_DRAFT:binding},context);

test('custom form produces a scope-only proposal for real input via the private binding', async () => {
  const page = await portal.fetch(new Request(customUrl),env,ctx);
  assert.match(page.headers.get('content-security-policy'), /form-action 'self'/);
  assert.match(await page.text(),/Pripraviť návrh/);
  const r = await customPost(undefined, {}, {fetch: async req => {
    assert.equal(req.url, 'https://hustle-draft.internal/internal/training/proposal');
    assert.equal(req.method,'POST');
    assert.deepEqual([...req.headers.keys()],['content-type']);
    return draft.fetch(req);
  }});
  assert.equal(r.status,200);
  assert.match(r.headers.get('cache-control'), /no-store/);
  const html = await r.text();
  assert.match(html,/Návrh ponuky: Čistý Rez/);
  assert.match(html,/Prehľad služieb &lt;test&gt;/);
  assert.match(html,/Telefón/);
  assert.match(html,/Iba streda/);
  assert.doesNotMatch(html,/<test>|Utorok|Štvrtok/);
});

test('custom proposal denies cross-site, unauthorized, malformed and oversized form submissions', async () => {
  const never = {fetch: () => assert.fail('Unexpected service call')};
  assert.equal((await customPost(undefined,{origin:'https://example.test'},never)).status,403);
  assert.equal((await customPost(undefined,{},never,{})).status,403);
  assert.equal((await customPost(new URLSearchParams({...customBody,send:'yes'}),{},never)).status,400);
  assert.equal((await customPost(new URLSearchParams({...customBody,project:'x'.repeat(9000)}),{},never)).status,400);
  const duplicate = new URLSearchParams(customBody);
  duplicate.append('project','Other');
  assert.equal((await customPost(duplicate,{},never)).status,400);
});

test('custom proposal rejects changed scope and action receipt from a provider', async () => {
  for (const change of [{deliverables:['Extra service']},{actionReceipts:[{sent:true}]}]) {
    const fake = {fetch: async req => {
      const expected = await (await draft.fetch(req)).json();
      return Response.json({...expected,...change});
    }};
    assert.equal((await customPost(undefined,{},fake)).status,503);
  }
  assert.equal((await draft.fetch(new Request('https://internal/internal/training/proposal',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({...customBody,payment:'true'}),
  }))).status,400);
});

test('revision keeps fields editable and download uses the latest validated draft', async () => {
  const first = await customPost();
  const firstHtml = await first.text();
  assert.match(firstHtml,/value="Čistý Rez"/);
  assert.match(firstHtml,/Prehľad služieb &lt;test&gt;/);
  assert.match(firstHtml,/Zobraziť upravený návrh/);
  const revision = new URLSearchParams({...customBody,fields:'Meno\nE-mail',availability:'Iba štvrtok'});
  const request = () => new Request(origin+'/trinity-rebuild/learn/hustle?proposal=download',
    {method:'POST',headers:{origin},body:revision});
  const bindings = {...env,HUSTLE_TRAINING_DRAFT:draft};
  const exportResult = await portal.fetch(request(),bindings,ctx);
  assert.equal(exportResult.status,200);
  assert.match(exportResult.headers.get('content-disposition'), /^attachment; filename="hustle-navrh.txt"$/);
  assert.match(exportResult.headers.get('content-type'),/^text\/plain/);
  assert.equal(exportResult.headers.get('cache-control'),'no-store');
  const contents = await exportResult.text();
  assert.match(contents,/• E-mail/);
  assert.match(contents,/Iba štvrtok/);
  assert.doesNotMatch(contents,/Iba streda|Telefón/);
  assert.equal((await portal.fetch(request(),bindings,{})).status,403);
  assert.equal((await portal.fetch(new Request(request().url),bindings,ctx)).status,405);
});

test('production owner can create and download a draft without training, customer sends or payments', async () => {
  const owner={access:{aud:'prod',getIdentity:async()=>({email:'owner@example.test'})}};
  const cfg={REBUILD_MODE:'access-portal',ACCESS_AUDIENCE:'prod',ACCESS_OWNER_EMAIL:'owner@example.test',
    HUSTLE_TRAINING_DRAFT:{fetch:()=>assert.fail('production must not call training service')}};
  const page='https://auru.space/learn/hustle';
  assert.match(await (await portal.fetch(new Request(page),cfg,owner)).text(), /Pripraviť vlastný návrh ponuky/);
  const build=(suffix, origin='https://auru.space')=>new Request(page+suffix,
    {method:'POST',headers:{origin},body:new URLSearchParams(customBody)});
  assert.equal((await portal.fetch(build('?proposal=custom'),cfg,{})).status,403);
  assert.equal((await portal.fetch(build('?proposal=custom','https://invalid.example'),cfg,owner)).status,403);
  assert.match(await (await portal.fetch(build('?proposal=custom'),cfg,owner)).text(),/Bez ceny, platobného odkazu a odoslania/);
  const downloaded=await portal.fetch(build('?proposal=download'),cfg,owner);
  assert.equal(downloaded.status,200);
  assert.match(downloaded.headers.get('content-disposition'), /hustle-navrh/);
  assert.match(await downloaded.text(),/Návrh ponuky: Čistý Rez/);
});

test('owner customer-copy preview matches the revised text download and safely renders text', async () => {
  const page = 'https://auru.space/learn/hustle';
  const owner = {access:{aud:'prod',getIdentity:async()=>({email:'owner@example.test'})}};
  const cfg = {REBUILD_MODE:'access-portal',ACCESS_AUDIENCE:'prod',ACCESS_OWNER_EMAIL:'owner@example.test'};
  const data = {...customBody,deliverables:'Prehľad služieb </textarea> & rozsah <test>'};
  const submit = (action) => portal.fetch(new Request(page+'?proposal='+action,
    {method:'POST',headers:{origin:'https://auru.space'},body:new URLSearchParams(data)}),cfg,owner);
  const preview = await submit('custom');
  const download = await submit('download');
  assert.equal(preview.status,200);
  assert.equal(download.status,200);
  const html = await preview.text();
  const copy = html.match(/<textarea id="hustle-customer-copy"[^>]+readonly>([\s\S]*?)<\/textarea>/)?.[1];
  assert.ok(copy);
  assert.match(copy,/&lt;\/textarea&gt; &amp; rozsah &lt;test&gt;/);
  const decoded = copy.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
  assert.equal(decoded,await download.text());
  assert.match(decoded,/Ďalší krok: Potvrďte prosím rozsah/);
  assert.doesNotMatch(decoded, /https?:\/\/|EUR/);
});
