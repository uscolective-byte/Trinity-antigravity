import { listOpsTickets } from './rebuild-ops-tickets.mjs';

// A read-only view over the existing owner-scoped operations ledger. A review
// decision is never an execution receipt and is not a Slack activity report.
export async function readEvolveReview(db, verifiedOwnerScope) {
  if (!verifiedOwnerScope || typeof db?.prepare !== 'function') {
    return { status: 'unavailable', tickets: [] };
  }
  try {
    const result = await listOpsTickets(db, verifiedOwnerScope);
    if (result.status !== 'ok' || !Array.isArray(result.tickets)) {
      return { status: 'unavailable', tickets: [] };
    }
    return { status: 'verified-read', tickets: result.tickets };
  } catch {
    return { status: 'unavailable', tickets: [] };
  }
}

const levels = [
  ['Elementary', 'Logic, algorithms, files and terminal'],
  ['Basic', 'HTML, CSS, JavaScript and JSON'],
  ['Developer', 'Python, Node.js, Java and APIs'],
  ['Full Stack', 'UI, backend, database integration and authentication'],
  ['Engineer', 'GitHub, debugging and automated tests'],
  ['Architect', 'System design, security and optimization'],
  ['Expert', 'Independent design, code, bug fixes, build and deployment evidence'],
];
const decisions = new Map([
  ['pending', 'Pending review'],
  ['approved', 'Review approved'],
  ['rejected', 'Review rejected'],
]);
function time(value) {
  if (!Number.isSafeInteger(value) || value < 0) return 'Unavailable';
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? 'Unavailable' : date.toISOString();
}

export function renderEvolveReview(prefix, review, escape) {
  const clean = value => escape(String(value ?? ''));
  const verified = review.status === 'verified-read';
  const records = verified ? review.tickets : [];
  const ledger = records.map(ticket =>
    '<li><h3>' + clean(ticket.title) + '</h3><p>Decision: ' +
    (decisions.get(ticket.status) ?? 'Unknown') +
    '. Execution: not verified.</p><p>Created (UTC): ' + clean(time(ticket.createdAt)) +
    (ticket.decidedAt == null ? '' : '<br>Decided (UTC): ' + clean(time(ticket.decidedAt))) +
    '</p><details><summary>Record identity</summary><code>' + clean(ticket.approvalId) +
    '</code></details></li>'
  ).join('');
  return '<div class="ops"><nav><a href="' + clean(prefix + '/workspace') + '">Back to workspace</a></nav>' +
    '<h1>Academy / Evolve</h1><p>Owner-only development review. Read-only; no agent, model, schedule, deployment or payment is started here.</p>' +
    '<section><h2>Operations review records</h2><p>Source: existing operations review ledger, scoped to the verified owner. Up to 50 latest records; not limited to development decisions.</p>' +
    (verified ? '<p>Ledger read verified for this request. Review decisions are not evidence of execution.</p>' :
      '<p>Ledger unavailable. Task progress cannot be verified.</p>') +
    (ledger ? '<ol aria-label="Owner development review records">' + ledger + '</ol>' :
      verified ? '<p>No review records found for this owner.</p>' : '') +
    '<p><a href="' + clean(prefix + '/ops') + '">Open existing operations review</a></p></section>' +
    '<section><h2>Practical Coding School (planned)</h2><p>Seven levels are a curriculum, not completed training. Level progress requires an independently checked artifact and evaluation.</p><ol>' +
    levels.map(([name, detail]) => '<li><strong>' + clean(name) + ':</strong> ' + clean(detail) + '</li>').join('') +
    '</ol><p>Slack team work and completion are not verified by this view. The former timed seven-day Academy schedule is not activated.</p></section></div>';
}
