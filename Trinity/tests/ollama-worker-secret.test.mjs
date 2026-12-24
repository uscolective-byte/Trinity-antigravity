import test from 'node:test';
import assert from 'node:assert/strict';
import { integrationSkills } from '../src/skillRegistry.js';
import { readOllamaWorkerSecret } from '../src/trinity-master-secrets.js';

test('Ollama web search can use an async Workers Secrets Store binding', async t => {
  let reads = 0;
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls++;
    assert.equal(url, 'https://ollama.com/api/web_search');
    assert.equal(init.headers.Authorization, 'Bearer fixture-only');
    return Response.json({ results: [{ title: 'Result', url: 'https://example.test', content: 'Evidence' }] });
  });
  const result = await integrationSkills.webSearch('Example', {
    OLLAMA_SECRET: { get: async () => { reads++; return ' fixture-only '; } },
  });
  assert.equal(reads, 1);
  assert.equal(calls, 1);
  assert.equal(result.results[0].title, 'Result');
  assert.doesNotMatch(JSON.stringify(result), /fixture-only|fallback-only/);
});

test('explicit Ollama key remains compatible and a failed binding cannot use another provider', async () => {
  const OLLAMA_SECRET = { get: async () => { throw new Error('fixture-only'); } };
  assert.equal(await readOllamaWorkerSecret({ OLLAMA_SECRET, OLLAMA_API_KEY: ' fallback-only ' }), 'fallback-only');
  assert.equal(await readOllamaWorkerSecret({ OLLAMA_SECRET, OPENAI_API_KEY: 'not-for-ollama' }), null);
});
