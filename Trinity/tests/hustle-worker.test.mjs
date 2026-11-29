import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/hustle-worker.js';
import { runHustleTrinityTask } from '../src/linkedin-hustle.js';

const request = (input, path = '/run') => new Request(`https://hustle.internal${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(input)
});

test('Trinity delegates web coding to the private Hustle Worker', async () => {
  const result = await runHustleTrinityTask({
    HUSTLE_SERVICE: {
      fetch(url, init) {
        return worker.fetch(new Request(url, init), {
          AI: {
            async run(_model, options) {
              assert.match(options.messages[0].content, /identifiers, filenames, comments, documentation, and technical explanations in English/);
              assert.match(options.messages[1].content, /Uprav kontaktný formulár/);
              return { response: 'Návrh zmeny formulára.' };
            }
          }
        });
      }
    }
  }, 'admin', { mode: 'code', prompt: 'Uprav kontaktný formulár' });

  assert.equal(result.ai_generated, true);
  assert.equal(result.output, 'Návrh zmeny formulára.');
});

test('Hustle Worker validates scope and reports template output when AI is unavailable', async () => {
  const response = await worker.fetch(request({ mode: 'proposal', prompt: 'Priprav ponuku na web' }), {});
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.ai_generated, false);
  assert.ok(result.output.trim());
  const unsupported = await worker.fetch(request({ mode: 'linkedin_post', prompt: 'Priprav príspevok' }), {});
  assert.equal(unsupported.status, 400);
  const codeResponse = await worker.fetch(request({ mode: 'code', prompt: 'Uprav kontaktný formulár' }), {});
  const codeResult = await codeResponse.json();
  assert.equal(codeResult.ai_generated, false);
  assert.match(codeResult.output, /^## Implementation outline/);
});

test('a failing Hustle binding is reported to Trinity as unavailable', async () => {
  await assert.rejects(
    runHustleTrinityTask({ HUSTLE_SERVICE: { fetch: async () => new Response(null, { status: 502 }) } },
      'admin', { mode: 'proposal', prompt: 'Priprav ponuku na web' }),
    { status: 503 }
  );
});
