# Academy / Evolve: owner development review

The workspace displays a sixth Evolve tab for the verified primary owner
of the auru.space Access portal. With the separately validated Owner alias
configuration, explicitly approved and individually verified aliases share this
capability; other authorized users retain the normal five tabs. Review records
remain scoped to the individual verified login. The tab links to the read-only `GET /academy/evolve` page.

## Implemented

- The route uses the verified founding-owner check. The alias configuration grants
  the same workspace owner capability only after Access verifies the actual login;
  no new role records, secret bindings, or database migrations are required.
- The existing `OPS_TICKETS` database provides up to 50 owner-scoped recent
  operations review records. Titles, decisions, timestamps and record IDs are
  shown, but review approval is never interpreted as an execution receipt.
- An absent or failing ledger is explicitly unavailable rather than an empty
  verified task list. The response is non-cacheable.
- The seven-level Practical Coding School curriculum is listed as planned.
  There are no inferred completion percentages or invented agent activity.

## Not implemented or activated by this change

The view does not run agents, contact Slack, create deployments, start the old
seven-day Academy automation, issue payments, access private user profiles,
or execute code. It does not expose the legacy self-modification API. The
existing separate operations review page remains the place for review records.
A real team execution record and independently checked artifact are required
before marking a future exercise complete.

## Verification

Run `node --test Trinity/tests/workspace-evolve.test.mjs` from repository root.
Tests use the actual operations migration and SQLite with the D1-shaped
adapter to exercise the production workspace gateway, owner scoping, HTML
escaping, non-owner/forged-header rejection, storage error and verified-empty
handling, and method restrictions. Live deployment and authenticated mobile
verification must be checked separately.
