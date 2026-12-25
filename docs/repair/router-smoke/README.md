# Trinity model smoke and D1 preflight safety repair

## Original uploaded files (exact)
- smoke-test-models.mjs: 31,362 bytes, SHA-256 e3cbbe1d4cc593d119691b999fc85ba540a9b7f283ae10d3daeae67036b10a9c.
- d1-preflight-reconcile.sql: 3,927 bytes, SHA-256 73236b601e95ac6fa475deb173463c545f11819fdcc9525d2adccf073681f621.

## Why the original is not authorized to run live
Node syntax check and help work. Original default catalog sends provider-supplied Authorization credentials to router-provided base_url, does not independently bind host or auth-env; live sends metered POSTs despite 0 EUR rule. Production tag controls local labeling, not provider isolation. Original marks success largely from HTTP status, stores redacted provider error bodies (potential residual sensitive data), emits INSERT SQL in a separate file and never executes SQL itself. The A/B/C evaluator defaults missing environment to staging, trusts success flags without actual receipt/artifact verification, and accepts empty registry. Real prepared router uses models/roles/policy, not its providers/models_registry/routes/agents structure. Exact offline reproduction with empty fixture and actual normalized router: original strict activation printed 0/0 READY_TO_ACTIVATE, exited 0. No network or credentials involved in reproduction.
The repair is an OFFLINE ONLY candidate, intentionally not a provider inference tool. No secret env reads, remote calls or SQL writes. It supports nonempty original legacy structure and normalized candidate (version/roles/models/policy); requires exactly 11 canonical agent IDs plus explicitly supported aliases, rejects empty/mixed/mismatched router structures, route errors, duplicate aliases, deprecated targets, untrusted legacy provider host URLs. No successful live model or agent gate is inferred from configuration.

Structural receipt checks require explicit staging, actual/not simulation/not dry-run, integer success and OK state, each A/B/C stage, trace/event/receipt IDs, distinct receipt/event IDs, full SHA256 artifact hash, commit/deployment, timestamp and declared zero cost. These fields are still untrusted user-supplied JSON until verified against actual readback of approved source/runtime. Even 33 structurally complete fixture rows cannot activate. Output always 0 READY, BLOCKED; strict/receipt-check exit 2. Live/catalog/production and emit-SQL modes blocked. No raw router auth env values logged.

## Database audit adjustment
Original active SQL has only SELECT metadata queries, but sends raw default expressions and index DDL; can expose embedded literals. It claims foreign-key inspection yet omits it, and commented follow-ups include application row contents. Replacement five SELECT statements omit all row values/counts, raw SQL and default literals; add actual FK and index metadata including implicit/partial/expression indexes.
Source comparison: canonical exact integration checkout HEAD a1836f24fed87e3b524cbbf24da645a2ea912bc7, Trinity/schema.sql. Local in-memory SQLite replay ONLY 289 CREATE TABLE/index statements; skipped 8 non-table/index statements (including PRAGMA, DELETE and triggers). 179 tables, 2 starter-pack collisions agents + conversations; 22 known overlapping registry tables, 204 overlapping columns, 111 index metadata rows, 2 FK metadata rows. Candidate authorizer and query_only tests confirmed artificial sensitive defaults/index predicates/rows are absent. No live D1 row or schema query. Canonical wrangler DB/TRINITY_D1 points to trinity-v03 with migrations dir, not trinity-development. Remote D1 target and existing schema must still be verified independently by the team before any actual reconciliation/migration.

## Reproduce locally
1. node --check smoke-test-models-safe.mjs
2. TRINITY_ROUTER_CANDIDATE=/path/to/authorized/models.router.json node --test test-smoke-safe.mjs
3. TRINITY_CANONICAL_SCHEMA=/path/to/exact/Trinity/schema.sql python3 test-d1-metadata.py
4. node smoke-test-models-safe.mjs --router=/path/to/models.router.json --mode=offline --strict (exit 2 explicitly signals no activation)
5. For actual independently obtained receipt export add --check-activation=/path/to/export.json. This verifies structure only and always blocks activation pending independent runtime evidence.
No real AI model, remote D1, Cloudflare Worker runtime, billing or production changes. Current Standard tariff hard-zero-cost proof absent; do not activate from these tests. Repository commit/push/deploy not performed.
