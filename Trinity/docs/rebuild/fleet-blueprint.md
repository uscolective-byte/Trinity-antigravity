# Trinity 78-Worker Rebuild Blueprint

## Design Principles
1. **Every observed Worker has a real job (78/78):** No silent dead code and no ambiguous duplicate responsibilities.
2. **Acyclic Service Binding topology:** Calls flow strictly top-down (`Edge -> Core -> Domain/Specialist -> Governance`). `X-Hop-Depth` caps call depth at `4` and blocks circular calls (`A -> B -> A`).
3. **Zero blind trust in HTTP headers:** Internal Worker calls carry an HMAC-SHA256 signed context (`X-Internal-Context` + `X-Internal-Sig`) bound to `traceId`, `callerId`, `role`, `scopes`, and optional `approvalId`. Forged or unsigned headers fail closed with `401`.
4. **Truth Policy 2.1 built into the runtime:** Generated text is always separated from executed tool receipts. Unverified claims about payments, token launches, sent emails, file writes, or command execution are blocked by `trinityguardiantruthverifierworker`.
5. **Cloud tools and PC Bridge are strictly isolated:** An offline PC Bridge never disables cloud tools (`trinity-tools` evaluates each tool domain independently).
6. **Training (`auru.dev`) and production (`auru.space`) never share storage or secrets.**

## First Wave Implemented Locally (No Deploy)
- `src/lib/service-client.mjs` — Typed internal Service Binding client (`callBoundWorker`, HMAC context signing, hop-depth guard, timeout, body size limit, fail-closed `ServiceEnvelope`).
- `src/lib/worker-runtime.mjs` — Standard runtime wrapper (`createWorker`) shared across rebuilt Workers (`/internal/health`, `/internal/manifest`, `/internal/execute`).
- `src/lib/tool-catalog.mjs` — Complete initial tool registry across Cloud, PC Bridge, AURA, Knowledge/Memory, Hustle/Treasury, and Governance domains.
- `src/workers/truth-verifier.mjs` — `trinityguardiantruthverifierworker`
- `src/workers/audit.mjs` — `trinity-audit` (SHA-256 hash-chained log + secret redaction)
- `src/workers/profile.mjs` — `trinity-profile` (roles, signed sessions, `propose -> approve -> consume` bound to `argsHash`)
- `src/workers/tools.mjs` — `trinity-tools` (domain-isolated tool router with approval + audit enforcement)
- `src/workers/bridge.mjs` — `trinity-bridge` (HMAC-SHA256 heartbeat + anti-replay nonce + locked execution gate)
