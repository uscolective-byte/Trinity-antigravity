# Trinity Core V2 candidate

Independent, local-only candidate for the rebuilt Trinity core. This package is not the live implementation of auru.space or auru.dev.

The local gateway checks Worker connections independently from inference. The candidate separates conversation, planning, and action completion; a proposed action or mock result is not proof of execution.

Run npm ci and npm test with Node.js 22.19 or newer. Tests use disposable state and fixtures; none requires production credentials. Offline inventory and its audit tests are not part of this public package. No production deployment command or route is provided.

## Start from zero

The isolated core exposes two additional requests on its internal request entry point:
`{"kind":"foundation"}` reports its identity, clean-start policy and catalog, while
`{"kind":"lesson","id":"truth"}` returns one of four Slovak onboarding lessons.
These requests do not need an inference provider, inherit no previous conversations
and cannot execute any catalog entry. Provider-generated chat remains text, not an
action receipt. Capability entries are catalog-only, not a connection status.

Before any cutover, test ordinary Slovak chat with a real provider and individually
verify every integration in staging; leave unverified integrations disabled and
retain the previous release as the rollback target. Do not copy production memory,
credentials, payments or pending tasks into this candidate.
