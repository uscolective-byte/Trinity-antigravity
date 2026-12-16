import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { handleWallet } from '../src/rebuild-wallet.mjs';

const fetchRoute = (path, method = 'GET') => {
  const request = new Request('https://auru.dev/trinity-rebuild/mobile/' + path, { method });
  return handleWallet(request, new URL(request.url), '/trinity-rebuild');
};
const address = '0x1234567890abcdef1234567890abcdef12345678';
const loadBrowser = async (result, chain = '0x2105', isMetaMask = true, onMethod = () => {}) => {
  const response = await fetchRoute('wallet/app.js');
  const status = { textContent: '' };
  let click;
  const button = { addEventListener(event, handler) { assert.equal(event, 'click'); click = handler; } };
  const methods = [];
  const handlers = new Map();
  const provider = { isMetaMask, on(event, listener) { handlers.set(event, listener); }, async request({ method }) {
    methods.push(method);
    onMethod(method);
    return method === 'eth_requestAccounts' ? result : chain;
  } };
  vm.runInNewContext(await response.text(), {
    window: { ethereum: provider },
    document: { querySelector(selector) { return selector === '#wallet-connect' ? button : status; } },
  });
  return { status, methods, click, handlers };
};

test('wallet route is GET-only, has no page network egress and identifies pending links', async () => {
  const response = fetchRoute('wallet/');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-security-policy'), /connect-src 'none'/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const html = await response.text();
  assert.match(html, /nie je pripojený ani overený/);
  assert.match(html, /Base Sepolia.*testovacia sieť/);
  assert.match(html, /href="\.\.\/">Späť/);
  assert.equal(fetchRoute('wallet/', 'POST').status, 405);
  assert.equal(fetchRoute('api/github'), null);
});
test('MetaMask browser script only requests account and network after click', async () => {
  for (const [chain, name] of [['0x2105', 'Base Mainnet'], ['0x14a34', 'Base Sepolia'], ['0x89', 'Polygon']]) {
    const browser = await loadBrowser([address], chain);
    assert.deepEqual(browser.methods, []);
    await browser.click();
    assert.deepEqual(browser.methods, ['eth_requestAccounts', 'eth_chainId']);
    assert.ok(browser.status.textContent.includes(name));
    assert.ok(browser.status.textContent.includes('0x1234…5678'));
    assert.ok(!browser.status.textContent.includes(address));
  }
});
test('missing provider, invalid address and adversarial chain return neutral text', async () => {
  const missing = await loadBrowser([address], '0x2105', false);
  await missing.click();
  assert.deepEqual(missing.methods, []);
  const bad = await loadBrowser(['<svg>']);
  await bad.click();
  assert.deepEqual(bad.methods, ['eth_requestAccounts']);
  assert.ok(!bad.status.textContent.includes('<svg>'));
  const forged = await loadBrowser([address], '<svg>');
  await forged.click();
  assert.match(forged.status.textContent, /iná alebo neznáma/);
  assert.ok(!forged.status.textContent.includes('<svg>'));
});

test('wallet changes clear a displayed result without background reads', async () => {
  const page = await loadBrowser([address]);
  await page.click();
  const before = [...page.methods];
  page.handlers.get('accountsChanged')([]);
  assert.doesNotMatch(page.status.textContent, /0x1234/);
  assert.deepEqual(page.methods, before);
});

test('the mobile wallet page and script require training Access and are absent in production', async () => {
  const { default: worker } = await import('../src/index.rebuild.js');
  const stage = { REBUILD_MODE: 'access-training', ACCESS_AUDIENCE: 'fixture' };
  const path = 'https://auru.dev/trinity-rebuild/mobile/wallet/';
  for (const suffix of ['', 'app.js']) {
    assert.equal((await worker.fetch(new Request(path + suffix), stage)).status, 403);
    const auth = { access: { aud: 'fixture', getIdentity: async () => ({ email: 'tester@example.test' }) } };
    assert.equal((await worker.fetch(new Request(path + suffix), stage, auth)).status, 200);
  }
  const prod = { REBUILD_MODE: 'access-portal', ACCESS_AUDIENCE: 'prod', ACCESS_OWNER_EMAIL: 'owner@example.test' };
  const owner = { access: { aud: 'prod', getIdentity: async () => ({ email: 'owner@example.test' }) } };
  assert.equal((await worker.fetch(new Request('https://auru.space/mobile/wallet/'), prod, owner)).status, 404);
});

test('a late network result cannot restore a stale account after a wallet switch', async () => {
  let resolveNetwork;
  const delayedNetwork = new Promise((resolve) => { resolveNetwork = resolve; });
  let markStarted;
  const started = new Promise((resolve) => { markStarted = resolve; });
  const page = await loadBrowser([address], delayedNetwork, true, (method) => {
    if (method === 'eth_chainId') markStarted();
  });
  const completion = page.click();
  await started;
  assert.ok(page.methods.includes('eth_chainId'));
  page.handlers.get('chainChanged')('0x89');
  resolveNetwork('0x2105');
  await completion;
  assert.match(page.status.textContent, /sieť sa zmenili/);
  assert.doesNotMatch(page.status.textContent, /0x1234|Base Mainnet/);
  assert.deepEqual(page.methods, ['eth_requestAccounts', 'eth_chainId']);
});
