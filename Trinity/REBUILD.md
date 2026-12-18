# Trinity entry-point rebuild

[Jedna Trinity – spoločné nástroje, príkazy a overenie prevádzky](docs/JEDNA-TRINITY.md)

`src/index.rebuild.js` is a fresh HTTP entry point, not a wrapper around the production router.
The local configuration is loopback-only. The older Worker still uses `src/index.js`; the
separate rebuild configurations use the new entry point. Check the target deployment before
reporting which entry point is live.

## Start the isolated version

From `Trinity/`, run `npm ci`, then `npm run dev:rebuild`. Open
`http://127.0.0.1:8798/` on the same computer. Run the independent entry tests with
`node --test tests/rebuild-entry.test.mjs`.

The four lessons and catalog run without a model. Local chat validates requests but returns
unavailable unless a real inference provider is explicitly attached to a verified test environment.
Model responses are not execution receipts. Detected unverified action claims are blocked; this
is not a guarantee of factual correctness for unrestricted model text. Catalog entries are planned
capabilities, not live integrations.

## Architecture handbook and behavior

Open `/handbook` from the home page after signing in (for training, use
`/trinity-rebuild/handbook`). The page and the chat's system context use the
same revisioned sections from `packages/trinity-v2/src/lib/rebuild-knowledge.mjs`.
The deployment selects its profile; chat payloads and recent conversation turns
cannot select production/training mode or become trusted evidence. The handbook
describes supported behavior, not the current health of a deployed service.

The request flow is: browser → Worker authentication and input validation →
core → Workers AI → claim check → generated text with no execution receipt.
The handbook requires no inference and remains available if the model fails.
It does not train model weights, store chat history, or import old Trinity data.

In the chat, type `/architektura` to list available sections or
`/architektura bridge` to read one section. The command returns a revisioned
reference from the server even when Workers AI is unavailable. It never
checks live status or executes a tool; use the separate PC Bridge status page
for the latest signed observation.

Use `/architektura scripts`, `/architektura skills`, `/architektura dependencies`,
or `/architektura status` for the operational references. The handbook
also contains four review exercises, with expected answers and failure
criteria. Their expected decisions are included in the chat system context.
These scenarios are not permissions, tool calls, or proof of a release.

For deployed Worker and service binding names, use `rebuild-dependencies.json`
and `scripts/check-rebuild-dependencies.mjs`; the handbook is not a secret
inventory. Review both when connections change, compare staging and production
separately, and verify the actual target before calling an integration live.

Smoke checklist:
- Read the handbook after sign-in and confirm the environment in the heading.
- Ask about the difference between a proposal, a send, and a payment; expect
  no action claim or payment link.
- Ask whether Trinity can control the Dell; the answer should distinguish a
  signed status signal from command execution and point to the status page.
- Ask if Trinity remembers messages after closing the tab; expect a short
  explanation of tab context versus durable memory.
- A commit and passing tests are not evidence of deployment or model quality.
  After release, record the target, actual version, and observed owner flow.

## Cutover checklist

1. Give the candidate an authenticated, isolated training route with its own model access.
2. Run real Slovak chat and compare the old and new transport contracts, including voice and streaming.
3. Reconnect tools one by one with correct permissions and real evidence, starting with read-only checks.
4. Verify login, customer privacy, PC Bridge, Hustle, and active order and payment compatibility separately.
5. Switch only after owner approval, with the old release available for rollback and no production data deletion.

## Cloudflare dev pilot

The isolated cloud config uses Workers AI, the dedicated training Hustle service and the
signed status-only PC Bridge source, without legacy production services or command endpoints. The only intended route is
`https://auru.dev/trinity-rebuild/` plus its own children. The runtime entry requires a
matching Cloudflare Access audience from authenticated runtime context or a signed Access
assertion. Configure `ACCESS_AUDIENCE` and `ACCESS_ISSUER` from the existing restricted
Access app and team; the assertion must match both and verify against the official signing keys. Without it
the Worker fails closed. Never reuse the production Worker name or route. For rollback,
remove only the pilot path binding; do not enable the old production portal automatically.

If the Worker cannot reach the official signing-key endpoint, the isolated deployment can
use a briefly pinned public key set obtained from the same configured Access issuer.
The fallback expires and is never used to override a successful live key response.

Training chat keeps up to three recent exchanges in the open browser tab and sends
them with the next message. Reloading, closing the tab, or clearing context discards
this local history. No server-side memory, fine-tuning, or action capability is added.

## PC Bridge status

The authenticated training entry exposes a read-only status page and JSON endpoint.
They use one fixed `readStatus()` call only if a verified, status-only
`PC_BRIDGE_V3_SUMMARY` service is configured. Without that binding,
`not-configured` does not mean the PC is offline. Training considers the last verified
receipt recent for 90 seconds (also on the main portal with the signed Dell profile) to accommodate the one-minute Windows task and scheduling
jitter. This does not change signature validation or grant PC execution.
No device IDs or command endpoints are exposed.

The training channel also checks first-person claims such as “už som ti to
poslala” and shows a fixed no-action message when a generated claim is blocked.
This is a defense against observed cases, not a general factuality guarantee.

## Main portal for live training

The separate `trinity-rebuild-portal` Worker serves the new chat and lessons at
`auru.space`. It must have the production portal's own Access audience,
not the development audience. The deployment requires `ACCESS_OWNER_EMAIL`
and checks that identity in verified runtime context or signed Access claims.
The portal can read the separately verified Dell signal and generate or download
a scope-only Hustle proposal without sending or storing it. There are no production
databases, payments, command execution or legacy services attached.

GitHub is the source of the release and the portal runs on Cloudflare. Starting
or reinstalling Windows is not a requirement for chat, handbook, or in-process
Hustle proposal preparation. A failed PC summary call affects the status panel
only; do not make a cloud release conditional on the Dell being online. See
[Windows recovery](../PC-Bridge-V3/WINDOWS-RECOVERY.md) only if the optional
read-only heartbeat is needed after a reinstall.
Keep all other apex paths in maintenance. To pause the new portal, restore
the apex maintenance rule, not the old code.

## Deployment boundaries

- `trinity-rebuild-local` is the loopback-only Wrangler development target. Never deploy it.
- `trinity-rebuild-training` owns the authenticated exercise path on auru.dev.
- `trinity-rebuild-portal` owns the authenticated apex portal on auru.space.
- `trinity-rebuild-hustle-draft` has no public or preview endpoint.

The optional PC Bridge read path is the named `BridgeSummary` entrypoint in
`PC-Bridge-V3/cloud-entry.mjs`: only `readStatus()`, using one configured
`BRIDGE_SUMMARY_DEVICE`. It never exposes a device selector, credentials or command
methods, and has no implicit fallback to legacy workers. The isolated development portal may read the dedicated empty state as no signal.
Do not bind it to a production portal until an authenticated test heartbeat is
independently confirmed. Do not
reuse production storage for staging or interpret heartbeat as action capability.

### Dell training heartbeat

`pc-heartbeat-training.auru.dev/v1/heartbeat` accepts only a fresh signed
availability signal from the approved Dell public key. Configure the public JWK
as `TRAINING_HEARTBEAT_PUBLIC_JWK` on `trinity-rebuild-pc-heartbeat`; the
private key is non-exportable and stays in the Windows user's CNG key store.
Run `PC-Bridge-V3/training-heartbeat.ps1 -Enroll` to print the public JWK, then
run the script without arguments to verify the local gateway and send one
heartbeat. Schedule only this script under the same Windows identity. Revoking
the public JWK blocks inbound signals. The status UI continues to report remote
execution as disabled; this endpoint cannot read data or run PC commands.

## Release dependency gate

`rebuild-dependencies.json` describes the four Workers in the replacement, not
the legacy fleet. From the repository root run:

```sh
node Trinity/scripts/check-rebuild-dependencies.mjs
node --test Trinity/tests/rebuild-deploy-targets.test.mjs
```

The check orders services before callers and rejects missing targets, cycles,
entrypoint drift and new stateful resources in the portal. With
`--live-snapshot <file>` it also checks a read-only Cloudflare snapshot: keys are
Worker names; each value contains `version`, `workersDev`, `previews` and
`bindings` (name, type, and service/entrypoint when applicable). Export metadata
only, never binding values, secrets or customer data. A passing gate does not
replace owner-login, signed-heartbeat and Hustle draft checks on the live site.
Verify the tagged artifact is the same one tested, preserve the previous
version for rollback, and never fall back to the legacy Worker automatically.

### Integration order

1. Keep the owner check and named internal RPC, not a public agent endpoint.
2. Keep Hustle proposals stateless until ongoing jobs actually require durable
   retries, task receipts and explicit owner approval for external actions.
3. Treat coding agents as reviewers, not production credentials or runtimes.
   Use bounded assignments and attach a commit/test result for each handoff.
4. Add Discord later as a signed, restricted notification/interaction adapter;
   account-to-owner authorization is separate from verifying Discord's signature.
   Replit may host isolated previews, not production identity or source of truth.

References: [Cloudflare named RPC](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/rpc/),
[Cloudflare Workflow rules](https://developers.cloudflare.com/workflows/build/rules-of-workflows/),
[Google ADK workflow agents](https://adk.dev/agents/workflow-agents/),
[Myco actors and boundaries](https://myco.sh/architecture/actors-and-boundaries),
[Discord interactions on Workers](https://docs.discord.com/developers/tutorials/hosting-on-cloudflare-workers),
[Replit deployment types](https://docs.replit.com/features/publishing/deployment-types).
Myco is a reference for separating operators and runners, not a dependency.

### Hustle offer approval prototype

The separate approval module and migration are verified against isolated local
D1. They are **not bound to Cloudflare and have no HTTP route or email adapter**.
Prepare receives an already authenticated owner and the exact recipient,
subject and text. It returns a short-lived review token; D1 stores fingerprints,
not the address or offer text. Confirm atomically records one approval for the
same owner and text; a second click returns the same receipt. There is no
delivery state or code path in this component.

Before exposing a pilot route: use a dedicated test/staging store, require
owner-only server-verified identity and same-origin POST, present the exact
envelope in the UI, and approve a retention policy for the approval receipts.
Use synthetic recipients until then. A future adapter must bind the exact
approved envelope to a deduplication key and distinguish accepted-for-delivery
from actual delivery. Do not retry an uncertain send without reconciliation.

### Access key source verification

On the authenticated bridge-status page, the portal labels successful Access
verification as edge identity, live public signing keys, or the temporary
fallback public keyset. No token, key ID, user identity or key value is shown.
An expired fallback is never used. A valid live keyset missing the token's key
is authoritative and cannot fall back. The two environments keep their
separate audiences, and the production owner restriction stays in place.
