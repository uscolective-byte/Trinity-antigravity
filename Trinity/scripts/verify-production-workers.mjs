import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const workers = ['trinity', 'trinity-hustle', 'trinity-hustle-scout'];
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function verifyProductionWorkers({ accountId, token, expectedSha, fetchImpl = fetch }) {
  if (!/^[0-9a-f]{32}$/i.test(accountId || '') || !token?.trim() || !/^[0-9a-f]{40}$/.test(expectedSha || '')) {
    throw new Error('Production verification requires a Cloudflare account, credential and exact commit SHA.');
  }
  async function get(name, suffix) {
    const url = 'https://api.cloudflare.com/client/v4/accounts/' + accountId + '/workers/scripts/' + name + suffix;
    const response = await fetchImpl(url, {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }
    }).catch(() => { throw new Error(name + ': Cloudflare verification request failed.'); });
    if (!response.ok) throw new Error(name + ': Cloudflare verification returned HTTP ' + response.status + '.');
    const data = await response.json().catch(() => null);
    if (data?.success !== true || !data.result) throw new Error(name + ': Cloudflare returned unverifiable metadata.');
    return data.result;
  }
  return Promise.all(workers.map(async name => {
    const { deployments } = await get(name, '/deployments');
    const current = Array.isArray(deployments) ? deployments[0] : null;
    const versions = current?.versions;
    if (!uuid.test(current?.id || '') || !Array.isArray(versions) || versions.length !== 1 ||
        versions[0]?.percentage !== 100 || !uuid.test(versions[0]?.version_id || '')) {
      throw new Error(name + ': Cloudflare did not report one active version serving 100% of traffic.');
    }
    const versionId = versions[0].version_id;
    const version = await get(name, '/versions/' + versionId);
    if (version.id !== versionId || version.annotations?.['workers/tag'] !== expectedSha) {
      throw new Error(name + ': active version does not match the approved commit.');
    }
    return { worker: name, deployment_id: current.id, version_id: versionId, traffic_percent: 100, commit_sha: expectedSha };
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const request = {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    token: process.env.CLOUDFLARE_API_TOKEN,
    expectedSha: process.argv[2]
  };
  if (!/^[0-9a-f]{32}$/i.test(request.accountId || '') || !request.token?.trim() || !/^[0-9a-f]{40}$/.test(request.expectedSha || '')) {
    console.error('Missing or invalid production verification configuration.');
    process.exitCode = 1;
  } else {
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        const verified = await verifyProductionWorkers(request);
        console.log(JSON.stringify(verified));
        break;
      } catch (error) {
        console.error('Verification attempt ' + attempt + ': ' + error.message);
        if (attempt === 4 || /HTTP (401|403)\b/.test(error.message)) { process.exitCode = 1; break; }
        await sleep(2500);
      }
    }
  }
}
