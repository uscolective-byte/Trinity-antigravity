# Durable conversation memory (review candidate)

Base: canonical main a1836f24fed87e3b524cbbf24da645a2ea912bc7.
No deployment, remote persistence, schema migration or live-model test is implied.

## Implemented by this candidate

The current workspace sends only three browser-supplied turns (800 characters
per side); the old /memory tool saves one separate 800-character note per verified
scope. Neither is full transcript history. The unified gateway deliberately
omits CHAT_MEMORY, so its availability must not be inferred.

This candidate adds opt-in **saved text conversations** at the actual authenticated
production workspace gateway. No default chat change and no tools are executed in
saved text mode. Authenticated API usage, same-origin:
- POST /api/workspace/conversations with JSON {"consent":true}, explicit 30-day
  retention agreement. Server returns a new random conversation ID.
- GET /api/workspace/conversations lists the login's unexpired conversations.
- POST /api/workspace/chat with {"message":"...","conversationId":"..."}.
  Never send a client-supplied history or webDraft in this mode. Slash commands
  are unsupported here; continue using ordinary chat for tools, coding commands
  and web artifacts. Natural-language text is handled by the ordinary
  non-executing inference core and its truth policy.
- GET /api/workspace/conversations?id=ID returns exact persisted user/assistant
  pairs with sequence, timestamps and independently rechecked checksums.
- DELETE /api/workspace/conversations?id=ID deletes the login's conversation
  and raw turns, verifies absence. The response is indistinguishable whether the
  identifier is unknown or belongs to another login. Browser clear is not delete.

Every accepted successful generated textual exchange stores full returned text,
up to 4000/8000 characters. Known secret patterns are rejected rather than
stored or forwarded in saved mode; do not treat this heuristic as comprehensive.
Failed, sensitive, tool and unverified replies are not retained; there is no
claim of universal cross-tool conversation capture. Current active memory is a
separate last-10 exact-turn working context capped at 12 KB. Older text is never
silently summarized, overwritten or truncated; retrieve independent raw evidence
using the GET endpoint. Long exchanges may be excluded from model context.
A digest checks row integrity against accidental edits; it is not cryptographic
authentication against a database administrator who can replace both data and
digest.

Isolation uses the original verified Access login scope, NOT shared founder
profile alias scope. No request may supply a user or storage scope. Reads and
writes are scoped by a SHA-256 login discriminator and server-issued UUID.
Every history read verifies all sequence/digest records. Compare-and-swap
append rejects concurrent stale-context sends. Explicit deletion during a model
call cannot resurrect a conversation. No new external service, network calls,
secret binding or privilege has been added.

Limits: 50 live conversations per login, 200 complete turns per conversation.
The cap rejects additional saved turns; no hidden deletion occurs. Expiry is
30 days from creation, not sliding; expired conversations are inaccessible and
physically purged the next time the same verified login creates a conversation.
Before rollout, configure and verify a separately reviewed scheduled purge for
expired idle-account rows and backup/restore retention. No purge job is enabled
here. Existing D1 isolation, at-rest protection, backups, user disclosures and
operator access must be reviewed before storing personal data. Explicit account
deletion is scoped to the transcript records and does not erase provider logs or
backups. No secret-pattern heuristic establishes safe handling of arbitrary
sensitive personal data.

## Rollout and test boundaries

Migration 0005 is a deliberately inactive review candidate at `docs/repair/durable-memory/0005_durable_conversations.candidate.sql`, outside both Wrangler migration directories. It is additive against existing OPS_TICKETS database binding, not
legacy DB and not CHAT_MEMORY. Migration is **not applied**. Before approval:
review actual D1 schema/binding, backup, migration rollback, access/retention,
UI opt-in and explicit history/export/delete affordances, and deploy to a
separately approved test environment. The durable route and server-owned inference context are disabled unless an expressly approved release provisions the exact string `TRINITY_DURABLE_CHAT_ENABLED=true`; by default the durable routes fail 404 before storage or inference. No current Wrangler variable is changed. With opt-in and explicit consent, missing schema or binding fail 503; existing stateless chat continues independently. User-facing browser
integration still required; this candidate is deliberately API-only and does not
change normal mobile chat or restart prior training tasks.

Run `node --test Trinity/tests/workspace-durable-chat.test.mjs`.
The actual production workspace routing and complete inference stack are driven
with deterministic AI fixtures, not a live model. SQLite implements D1-shaped
transaction results locally. Test restarts a fresh Node process using the
on-disk database, independently reads raw ten-turn evidence, verifies supplied
working context, and checks users/scopes, secret rejection, tampering,
concurrency and deletion. This is proof of persistence and context transmission,
not proof of live-model recall or a deployed tenant.

## P0 reference v2.0 increment (review only, 25 December 2026)

This additive increment is based on integrated local commit
49c7d447f0850702298313ee83370e0b4afce8f3 and the owner-provided
Brain/Synergy/Memory v2.0 and GDPR P0 reference documents. It adapts them
to the existing disabled D1 design rather than copying insecure sample code
or creating a second competing memory engine.

- `TRINITY_DURABLE_CHAT_ENABLED` must be exactly the string `true`; it
  remains **off**. Both new routes follow the existing verified Access-login
  check, same-origin POST gate and scope hashing. Never accept user scope from
  request JSON, prompt, owner alias or an unverified header.
- `POST /api/workspace/conversations/search` with
  `{"query":"literal text","limit":10}` searches the verified user's
  unexpired transcripts using literal SQLite substring matching (ASCII
  case-insensitive, not semantic/vector search; wildcard characters are
  literal). Optional `conversationId` limits the owner's conversation;
  optional `cursor` contains the exact `conversationId` and `seq`
  from the returned `nextCursor`. Max 20 results/page. No model or tools
  are called. Only matching source rows are integrity-checked; zero matches
  do not prove global history completeness. Search uses the body instead
  of placing sensitive terms in URLs and rejects recognized secret patterns.
  Cross-conversation pages are ordered by UUID then sequence and are not
  a cross-request transaction snapshot; concurrent additions can be missed
  before the cursor. Use the per-conversation raw export below for a pinned
  archive window.
- `GET /api/workspace/conversations?id=ID&limit=20` returns the first
  chronological page and `through` watermark. Follow with
  `?id=ID&limit=20&after=NEXT&through=ORIGINAL`. Maximum 50 turns/page.
  Rechecks the entire bounded conversation before returning a page. An append
  after the first page cannot change the pinned export window. Old full GET
  remains compatible. Erasure invalidates access to the conversation.
- Each successful saved-text response now exposes `workingSourceTurns`
  (sequence, digest, recorded time) from the exact selected prior turns
  transmitted to the deterministic inference interface. This is source
  provenance, NOT evidence that a live model correctly understood or used
  those turns. No model-generated goal/fact is silently promoted to
  confirmed working memory. Structured preferences, persisted goals,
  multi-agent working memory and procedural/audit memory integration remain
  separate future work requiring consent, source evidence and concurrency
  review. The previous last-ten/12KB context bound and 200-turn/30-day
  candidate policy remain unchanged.
- `POST /api/workspace/conversations/erase` requires exactly
  `{"confirm":"ERASE_SAVED_TEXT_MEMORY"}` from the verified login.
  A D1 transaction deletes all current and expired saved-text turns and
  conversations in that login's scope, reads both tables back and inserts
  a random, minimized receipt with timestamp and fixed category.
  The candidate-only receipt table contains neither user identifier, subject
  hash, raw message, reason text nor count. This is minimized evidence, not
  a legal guarantee of anonymization: timestamp and receipt possession may
  still be correlatable. The receipt is append-only via this endpoint; no
  tamper-proof hash-chain/operator immutability is claimed. Missing receipt
  schema causes failure; test fixture verifies atomic rollback.
  A stale inference cannot recreate an erased conversation. Data already
  transmitted to a model or read by a caller cannot be recalled remotely.
  New conversations require new explicit consent; erasure is point-in-time.

**Not account-wide GDPR erasure.** This implementation has no mapping of
separate R2 objects, Vectorize IDs, third-party/provider records, legacy
profiles, manual notes, logs or backups to the verified subject. It
expressly excludes those surfaces. A separate verified inventory, complete
paginated deletion and receipt checks for each actual binding would be
required; the reference JavaScript's single R2 list call and empty vector
deletion branch are not copied. The receipt is not a legal compliance
attestation. No real data erasure was performed.

The extended SQL remains in `docs/repair/durable-memory/0005_durable_conversations.candidate.sql`,
outside auto migration directories. It does not activate the feature or
change production configuration. All original rollout gates remain:
actual deployed D1 binding/schema, backup/retention/purge review,
separate data-rights path even when chat storage is disabled, UI explicit
consent/read/export/erase controls, authorization test, signed-in mobile
and real-model checks. No live model or D1 operation was performed.

Synthetic integration tests use a D1-shaped SQLite adapter through the
canonical gateway: ten complete exchanges after process restart,
cross-login/missing scope, no model invocation during literal recall,
tampered source rejection, pinned pagination despite concurrent append,
working-source digest evidence, explicit scope erasure, receipt minimization,
rollback on missing receipt table, in-flight inference and default-off gate.
