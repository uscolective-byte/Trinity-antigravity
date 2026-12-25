# NEO — software Sensei
Status: CONCEPT_OR_PROTOTYPE; local source candidate, not an independent runtime.

The existing `/agent neo` advisory coordinator is the single Neo role used here.
`/agent neo profil` shows the contract and `/agent neo report` reports the
unverified state. The advisory command may return a proposed plan/diff;
it does not read the repository, run tools, edit code, dispatch other agents,
store ADR memory, approve or deploy. It uses the current shared chat model and
does not assert cross-provider availability.

## Sensei cycle
1. Recon: real repository paths, symbols, dependencies, call sites and existing tests.
2. Contract and threat check: inputs, outputs, edge cases, authorization, tenant scope,
   costs, invariants and rollback.
3. Minimal patch: root cause, atomic reversible changes and pinned dependencies.
4. Self-verify: actual compiler/lint/type/test runs or specifically report unavailable
   checks, exit codes, test counts and source references.
5. Adversarial review: independent Jericho/Smith verification with unseen boundary,
   race, timeout and injection inputs; self-review is not independent evidence.
6. Documentation and training: 1+1, an ADR/root-cause lesson and Morpheus
   gives Trinity a new independent task without answer hints.

The development team develops Trinity's abilities, never executes her exam
for her. The failed attempt stays recorded; a generic fix and new held-out
attempt are required. No silent fallback, secrets, hardcoded test answers or
unapproved cost. Unknown model, route, tool or agent availability stays unverified.

## Local verification
Use the existing repo PR template and CI. The added focused tests import the
real advisory and authorization code; model responses in these tests are
controlled fixtures, not independent agent or live provider receipts.
`node --test Trinity/tests/neo-sensei.test.mjs` runs those tests (Node 24 here).
Run the repository's existing build, tests and checks when available. Before review, scan committed PR changes with `node scripts/neo-sensei-secret-scan.mjs <base-commit-sha> <candidate-commit-sha>`. It scans Git text blobs, never symlinks or arbitrary paths, reports categories/counts only and is a heuristic, not a proof of secret absence.
The constructor must not be extended to pass tool bindings or historical messages.
The model's plan does not become an execution receipt.

Use short-lived protected PRs in uscolective-byte/Trinity-antigravity and
controlled production release to auru.space. auru.dev only generated website
previews. No changed DNS, bindings, workflow or deployment in this candidate.
