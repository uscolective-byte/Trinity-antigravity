import test from 'node:test';
import assert from 'node:assert/strict';
import portal from '../src/index.rebuild.js';
import { renderSchoolPage, schoolClientJs } from '../src/rebuild-school-ui.mjs';

const ownerCtx = {
  access: {
    aud: 'test-aud',
    getIdentity: async () => ({ email: 'owner@example.test' }),
  },
};

const env = {
  REBUILD_MODE: 'access-portal',
  ACCESS_OWNER_EMAIL: 'owner@example.test',
  ACCESS_AUDIENCE: 'test-aud',
};

test('school UI requires verified Access and serves HTML + valid client JS', async () => {
  const anon = await portal.fetch(new Request('https://auru.space/school'), env, {});
  assert.equal(anon.status, 403);

  const page = await portal.fetch(new Request('https://auru.space/school'), env, ownerCtx);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Škola &amp; Tréning Trinity/);
  assert.match(html, /id="school-add-form"/);
  assert.match(html, /id="school-custom-list"/);
  assert.match(html, /id="school-domain-filter"/);
  assert.match(html, /id="school-export-json"/);
  assert.match(html, /createMcpHandler/);
  assert.match(html, /MoveIt 2/);
  assert.match(html, /approvalRequired=true/);

  const jsRes = await portal.fetch(new Request('https://auru.space/assets/school.js'), env, ownerCtx);
  assert.equal(jsRes.status, 200);
  const js = await jsRes.text();
  assert.doesNotThrow(() => new Function(js));
  assert.doesNotThrow(() => new Function(schoolClientJs));
  assert.match(renderSchoolPage('/trinity-rebuild'), /src="\/trinity-rebuild\/assets\/school\.js"/);
});
