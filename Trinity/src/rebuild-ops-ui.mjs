export const opsCss = `
.ops { max-width: 62rem; margin: 2rem auto; padding: 0 1rem; font-family: system-ui, sans-serif; line-height: 1.5 }
.ops ol, .ops ul { padding-inline-start: 1.4rem }
.ops section { border-top: 1px solid; margin-block: 1rem; padding-block: .5rem }
.ops form { display: flex; flex-wrap: wrap; align-items: end; gap: .75rem; margin-block: 1rem }
.ops input, .ops button { font: inherit; max-width: 100%; padding: .3rem .55rem }
.ops code { overflow-wrap: anywhere }
.ops li { margin-block: .5rem }
`;

const decisionLabels = new Map([
  ['approved', 'Schválené'], ['rejected', 'Zamietnuté'], ['pending', 'Čaká na rozhodnutie'],
]);

export function renderOps(prefix, { mode, rows = [], ticketsEnabled = false, tickets = [] }, escape) {
  const clean = (value) => escape(String(value ?? ''));
  const root = clean(prefix + '/');
  const action = clean(prefix + '/ops/tickets');
  const modeLabel = mode === 'access-portal' || mode === 'production' ? 'Produkcia'
    : mode === 'access-training' || mode === 'staging' || mode === 'training' ? 'Tréning'
    : 'Lokálne alebo neurčené prostredie';
  const services = rows.map(({label, status, detail}) => '<li><strong>' + clean(label) +
    '</strong>: ' + clean(status) + (detail ? '<p>' + clean(detail) + '</p>' : '') + '</li>').join('');
  const ticketRows = tickets.map(({approvalId, argsHash, title, status}) => {
    const form = ticketsEnabled && status === 'pending' && approvalId && argsHash
      ? '<form method="post" action="' + action + '">' +
        '<input type="hidden" name="approvalId" value="' + clean(approvalId) + '">' +
        '<input type="hidden" name="argsHash" value="' + clean(argsHash) + '">' +
        '<button name="decision" value="approved">Schváliť</button>' +
        '<button name="decision" value="rejected">Zamietnuť</button></form>' : '';
    return '<li><strong>' + clean(title) + '</strong> <code>' + clean(approvalId) + '</code>' +
      '<p>Rozhodnutie: ' + (decisionLabels.get(status) ?? 'Neznámy stav') +
      '. Vykonané: nie.</p><details><summary>Podrobnosti a SHA-256</summary><code>' + clean(argsHash) + '</code></details>' + form + '</li>';
  }).join('');
  return '<div class="ops"><nav><a href="' + root + '">Späť na Trinity</a></nav>' +
    '<h1>Prevádzka Trinity</h1><p>Prostredie: <strong>' + modeLabel + '</strong></p>' +
    '<section><h2>Stav služieb</h2>' + (services ? '<ul>' + services + '</ul>' : '<p>Stav služieb nie je dostupný.</p>') +
    '<ul><li>Staré automatizácie: toto prostredie ich nespúšťa.</li><li>Base: vypnuté.</li></ul></section>' +
    '<section><h2>Lístky a schvaľovanie</h2><p>Názov môže obsahovať pracovný kontext, nie heslo, kľúč ani citlivé údaje. Schválenie iba zaznamená rozhodnutie. Nič nespustí ani neodošle.</p>' +
    (ticketsEnabled ? '<form method="post" action="' + action + '"><label for="ops-title">Názov lístka<br>' +
      '<input id="ops-title" name="title" type="text" required maxlength="120"></label>' +
      '<button type="submit">Vytvoriť lístok</button></form>' : '<p>Ukladanie lístkov nie je dostupné.</p>') +
    (ticketRows ? '<ol aria-label="Lístky">' + ticketRows + '</ol>' :
      ticketsEnabled ? '<p>Zatiaľ nie sú uložené žiadne lístky.</p>' : '') + '</section></div>';
}
