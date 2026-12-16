import test from 'node:test';
import assert from 'node:assert/strict';
import { createApprovedGitHubIssue, normalizeGitHubIssue } from '../src/rebuild-github-writer.mjs';

const env = { TRINITY_GITHUB_ISSUES_TOKEN: 'fixture_not_a_live_token' };
const issue = { title: ' Lokal test ', body: 'line\r\nnext' };
const canonical = 'https://github.com/uscolective-byte/Trinity-antigravity/issues/19';

test('approved adapter performs exactly one fixed repository POST and validates a canonical receipt', async () => {
  let calls = 0;
  const created = await createApprovedGitHubIssue(env, issue, { fetcher: async (target, options) => {
    calls++;
    assert.equal(target, 'https://api.github.com/repos/uscolective-byte/Trinity-antigravity/issues');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'manual');
    assert.deepEqual(JSON.parse(options.body), { title: 'Lokal test', body: 'line\nnext' });
    assert.equal(options.headers.authorization, 'Bearer fixture_not_a_live_token');
    return Response.json({ number: 19, html_url: canonical, extra: 'private' }, { status: 201 });
  } });
  assert.equal(calls, 1);
  assert.deepEqual(created, { status: 'created', issueNumber: 19, issueUrl: canonical });
});

test('rejects arbitrary destination, controls, credential header injection and absent binding before fetch', async () => {
  assert.equal(normalizeGitHubIssue({ ...issue, repo: 'other/repo' }), null);
  const never = { fetcher: async () => assert.fail('must not fetch') };
  assert.deepEqual(await createApprovedGitHubIssue(env, { ...issue, title: 'fake\nheader' }, never), { status: 'invalid-input' });
  assert.deepEqual(await createApprovedGitHubIssue({}, issue, never), { status: 'not-configured' });
  assert.deepEqual(await createApprovedGitHubIssue({ TRINITY_GITHUB_ISSUES_TOKEN: 'long_valid_token\r\ncontrol' }, issue, never), { status: 'not-configured' });
});

test('no redirects and no success on mismatched issue data, temporary failure or timeout', async () => {
  for (const [status, payload] of [
    [302, { number: 19, html_url: canonical }],
    [201, { number: 18, html_url: canonical }],
    [201, { number: 19, html_url: canonical + '?extra=true' }],
    [201, { number: '19', html_url: canonical }],
    [503, { number: 19, html_url: canonical }],
  ]) {
    const result = await createApprovedGitHubIssue(env, issue, { fetcher: async () => Response.json(payload, { status }) });
    assert.deepEqual(result, { status: 'unconfirmed' });
  }
  let signal;
  let calls = 0;
  const result = await createApprovedGitHubIssue(env, issue, { timeoutMs: 20, fetcher: async (_target, options) => {
    calls++;
    signal = options.signal;
    return new Promise(() => {});
  } });
  assert.deepEqual(result, { status: 'unconfirmed' });
  assert.equal(signal.aborted, true);
  assert.equal(calls, 1);
});
