# Trinity Core V2 candidate

Independent, local-only candidate for the rebuilt Trinity core. This package is not the live implementation of auru.space or auru.dev.

The local gateway checks Worker connections independently from inference. The candidate separates conversation, planning, and action completion; a proposed action or mock result is not proof of execution.

Run npm ci and npm test with Node.js 22.19 or newer. Tests use disposable state and fixtures; none requires production credentials. Offline inventory and its audit tests are not part of this public package. No production deployment command or route is provided.
