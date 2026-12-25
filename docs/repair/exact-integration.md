# Local repair candidate: exact integration

**Status: local review candidate, not deployed.** Canonical base: `a1836f24fed87e3b524cbbf24da645a2ea912bc7` (`uscolective-byte/Trinity-antigravity`). The public migrated repository and training source are distinct and have separate patches. No production or training Worker, binding, credential, database, domain, account, OAuth, or external service was modified.

## Candidate scope

- Documentation 1+1: current README and exact previous Git blob; CI checks retention without purging history. New documentation is not falsely marked published.
- `/` and `@` command picker: existing command catalogue and bounded coding draft, not arbitrary terminal execution.
- Tenant profile: isolated access/data validation helper and inactive SQL under `docs/tenant-profile`; no live migration, route or owner change.
- USW asset validation: content and exact storage readback, with separate local fixture tests; no uploaded logo, provider or generated public site. Helper not wired into the live route.
- Media: explicitly disabled unless approved runtime opt-in, format checks and exact storage readback. The three image entry paths use gating. Video requires verified output; unavailable media fails closed rather than returning an invented success. The guard checks JPEG structure, not artistic quality. Old tests that accepted fake JPEG strings without opt-in were changed to require denial then a bounded structural fixture with readback, and private retrieval independently checks authorization. A synthetic marker-only fixture is not a real generated photograph. No provider was called.
- Gmail: one-thread read/draft candidate with injected test fixtures, no real OAuth, send, API call, or runtime registration.
- Model routing: all 50 desired candidate records start disabled; planning only, no verified providers, no purchase or execution.
- Unified chat: closes one malformed nested test so the real assertions execute, rather than deleting the failing test.

## Release gate

All provider-dependent proofs are local fixtures, never live service receipts. The test fetch guard denies non-loopback external fetch. Dry-run build checks source and configuration, not a deployed service. A local green test suite cannot establish a live login, API connection or agent autonomy. The currently active main-branch Workers Builds trigger means an ordinary main push, even documentation-only, can deploy; **do not push main to publish this candidate without a separate reviewed release gate**. No staging, training, media, or production rollout is part of this artifact.

Retain current documentation and the preceding exact blob; release evidence generated on actual deployment must be a separate receipt. Never copy secrets or use a test fixture as proof of a real action.
