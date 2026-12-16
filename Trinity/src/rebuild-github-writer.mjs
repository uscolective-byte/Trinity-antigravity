const endpoint = 'https://api.github.com/repos/uscolective-byte/Trinity-antigravity/issues';
const canonical = 'https://github.com/uscolective-byte/Trinity-antigravity/issues/';
const encoder = new TextEncoder();
const maxResponse = 64 * 1024;

// Caller must separately verify, bind and consume the owner's one-use approval.
export function normalizeGitHubIssue(input) {
  if (!input || Object.getPrototypeOf(input) !== Object.prototype ||
      Object.keys(input).some((key) => key !== 'title' && key !== 'body')) return null;
  const { title, body } = input;
  if (typeof title !== 'string' || title.length > 200 || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(title) ||
      typeof body !== 'string' || body.length > 10000 ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\p{Cs}]/u.test(body)) return null;
  const checkedTitle = title.trim().normalize('NFC');
  const checkedBody = body.replaceAll('\r\n', '\n').replaceAll('\r', '\n').trim().normalize('NFC');
  if (!checkedTitle || checkedTitle.length > 200 || encoder.encode(checkedBody).length > 16000) return null;
  return { title: checkedTitle, body: checkedBody };
}

async function boundedJSON(response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error('missing-body');
  try {
    let count = 0;
    let message = '';
    const decoder = new TextDecoder('utf-8', { fatal: true });
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(message + decoder.decode());
      count += value.byteLength;
      if (count > maxResponse) {
        reader.cancel().catch(() => {});
        throw Error('body-too-large');
      }
      message += decoder.decode(value, { stream: true });
    }
  } finally { reader.releaseLock(); }
}

export async function createApprovedGitHubIssue(env, input, { fetcher = globalThis.fetch, timeoutMs = 5000 } = {}) {
  const issue = normalizeGitHubIssue(input);
  if (!issue) return { status: 'invalid-input' };
  const secret = env?.TRINITY_GITHUB_ISSUES_TOKEN;
  if (typeof secret !== 'string' || !/^[a-zA-Z0-9_]{16,512}$/.test(secret)) return { status: 'not-configured' };
  const controller = new AbortController();
  const remote = async () => {
    const response = await fetcher(endpoint, {
      method: 'POST', redirect: 'manual', signal: controller.signal,
      headers: {
        authorization: 'Bearer ' + secret,
        accept: 'application/vnd.github+json',
        'content-type': 'application/json',
        'user-agent': 'Trinity-Approved-Issue',
        'x-github-api-version': '2022-11-28',
      },
      body: JSON.stringify(issue),
    });
    if (response.status !== 201) {
      response.body?.cancel().catch(() => {});
      return { status: [400, 401, 403, 404, 422, 429].includes(response.status) ? 'rejected' : 'unconfirmed' };
    }
    const data = await boundedJSON(response);
    if (!Number.isSafeInteger(data?.number) || data.number <= 0 ||
        data.html_url !== canonical + data.number) return { status: 'unconfirmed' };
    return { status: 'created', issueNumber: data.number, issueUrl: data.html_url };
  };
  let timer;
  try {
    return await Promise.race([remote(), new Promise((resolve) => {
      timer = setTimeout(() => { controller.abort(); resolve({ status: 'unconfirmed' }); }, timeoutMs);
    })]);
  } catch {
    return { status: 'unconfirmed' };
  } finally {
    clearTimeout(timer);
  }
}
