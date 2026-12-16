const headers = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' };
const csp = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
const script = [
  "const button = document.querySelector('#wallet-connect');",
  "const status = document.querySelector('#wallet-status');",
  "const names = new Map([['0x2105','Base Mainnet'],['0x14a34','Base Sepolia'],['0x89','Polygon']]);",
  "let observedProvider;",
  "let walletRevision = 0;",
  "const clearWallet = () => {",
  "  walletRevision += 1;",
  "  status.textContent = 'Účet alebo sieť sa zmenili. Ak chceš nový náhľad, pripoj peňaženku znova.';",
  "};",
  "button.addEventListener('click', async () => {",
  "  const provider = window.ethereum;",
  "  if (!provider?.isMetaMask || typeof provider.request !== 'function') {",
  "    status.textContent = 'MetaMask tu nie je dostupný. Otvor stránku v prehliadači s MetaMask.';",
  "    return;",
  "  }",
  "  if (button.disabled) return;",
  "  button.disabled = true;",
  "  if (observedProvider !== provider) {",
  "    for (const event of ['accountsChanged', 'chainChanged', 'disconnect']) {",
  "      observedProvider?.removeListener?.(event, clearWallet);",
  "      provider.on?.(event, clearWallet);",
  "    }",
  "    observedProvider = provider;",
  "  }",
  "  const revision = walletRevision;",

  "  status.textContent = 'Čakám na potvrdenie v MetaMask…';",
  "  try {",
  "    const accounts = await provider.request({ method: 'eth_requestAccounts' });",
  "    const address = Array.isArray(accounts) ? accounts[0] : null;",
  "    if (typeof address !== 'string' || !/^0x[0-9a-f]{40}$/i.test(address)) {",
  "      status.textContent = 'MetaMask neposkytol platnú verejnú adresu.';",
  "      return;",
  "    }",
  "    const chain = await provider.request({ method: 'eth_chainId' });",
  "    if (revision !== walletRevision) return;",
  "    const network = typeof chain === 'string' ? names.get(chain.toLowerCase()) : undefined;",
  "    status.textContent = 'Adresa: ' + address.slice(0,6) + '…' + address.slice(-4) + '. Sieť: ' + (network || 'iná alebo neznáma') + '. Iba čítanie, žiadna platba.';",
  "  } catch { status.textContent = 'Spojenie nebolo potvrdené alebo MetaMask neodpovedá.'; }",
  "  finally { button.disabled = false; }",
  "});",
].join('\n');

export function handleWallet(request, url, prefix) {
  if (prefix !== '' && prefix !== '/trinity-rebuild') return null;
  const base = prefix + '/mobile/wallet/';
  if (url.pathname !== base && url.pathname !== base + 'app.js') return null;
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { ...headers, allow: 'GET' } });
  if (url.pathname.endsWith('/app.js')) return new Response(script, {
    headers: { ...headers, 'content-type': 'application/javascript; charset=utf-8' },
  });
  const html = '<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Peňaženka Trinity</title><link rel="stylesheet" href="../style.css"><main><p><a href="../">Späť na Trinity Mobile</a></p><h1>Peňaženka Trinity</h1><p>Súkromný pilot. Po potvrdení v MetaMask sa v tejto karte zobrazí skrátená verejná adresa a zvolená sieť. Celú adresu Trinity neposiela na server ani neukladá. Nepodpisuje transakcie, neprepína sieť a nesmeruje platby. Na mobile otvor túto adresu v prehliadači MetaMask. Prístup vieš odobrať v MetaMask.</p><button id="wallet-connect" type="button">Pripojiť MetaMask iba na čítanie</button><p id="wallet-status" aria-live="polite">Peňaženka nie je pripojená.</p><p>Rozpoznané siete: Base Mainnet, Base Sepolia (testovacia sieť) a Polygon. Všetky používajú rovnaký formát verejnej adresy (0x a 40 hexadecimálnych znakov). Samotná adresa neurčuje sieť.</p><h2>Tetrakis</h2><p>Vydanie Tetrakis ani jeho tokenová adresa nie sú overené. Platby Tetrakis nie sú dostupné.</p><h2>Revolut Pro</h2><p>Revolut Pro nie je pripojený ani overený. <a href="https://help.revolut.com/en-SK/help/more/revolut-pro/accepting-customer-payments/question-revolut-pro-invoices/" rel="noreferrer">Oficiálny návod Revolut Pro k faktúram</a>.</p></main><script src="app.js" defer></script></html>';
  return new Response(html, { headers: { ...headers, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp } });
}
