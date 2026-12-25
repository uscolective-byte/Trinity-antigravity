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
