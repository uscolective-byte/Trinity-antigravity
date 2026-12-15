# Trinity Single-Repository Architecture

This document defines the unified single-repository structure for `uscolective-byte/Trinity-antigravity` (`main`), the canonical verification suite, and the staged V2 Core Rebirth rollout plan. All runtime and release decisions follow Truth Policy 2.1 (`NO RECEIPT = NO SUCCESS, NO EVIDENCE = NO FACT`).

---

## 1. Canonical Repository Layout

All active Trinity production Workers, V2 core packages, standalone services, desktop bridges, smart contracts, and verification suites live inside this single repository:

| Path | Role & Ownership |
| --- | --- |
| `Trinity/` | Primary production Cloudflare Worker (`trinity`, custom domain `auru.space`) and isolated staging Worker (`trinity-staging`, custom domain `auru.dev`), including D1 migrations (`0001`..`0070`), `Trinity/src/lib/` unified governance/commerce modules, `Trinity/docs/rebuild/` 78-worker blueprint, and the primary unit/E2E suite (`Trinity/tests/`). |
| `packages/trinity-v2/` | Complete V2 Core Rebirth package consolidated from the isolated `Trinity-Rebuild` workspace: rebuilt governance/AI Workers (`truth-verifier`, `audit`, `profile`, `tools`, `bridge`, `ai-router`, `core-v2-candidate`), Codex advisory planner & `trinity-core-v2`, reference service-binding gateway/health/chat Workers, D1 commerce migrations, acyclic topology validator (`scripts/check-architecture.mjs`), and 13 isolated workerd/Miniflare test suites (`58` tests). |
| `trinity-cron/` | Standalone Cloudflare Cron Worker (`trinity-cron`) running scheduled health/readiness probes and read-only operational checks with its own test suite (`trinity-cron/tests/`). |
| `services/trinity-treasury/` | Standalone Treasury Worker (`trinity-treasury`) managing fail-closed Tetrakis (`TTK`) payment status and public recipient configuration (`TRINITY_OWNER_EVM_WALLET` / `TTK_PAYMENT_RECIPIENT`, zero private keys). |
| `services/trinity-discord-bot/` | Zero-dependency Node 22+ Discord Gateway v10 operations & community bot reading `DISCORD_TOKEN` strictly from environment variables (fail-closed exit code `2` when unset) with local Ollama fallback and unit smoke tests (`services/trinity-discord-bot/tests/bot.test.mjs`). |
| `Jericho-Worker/` | Standalone read-only EVM/Base on-chain inspection Worker (`jericho123`, zero private keys) with unit tests (`Jericho-Worker/tests/`). |
| `Local-Desktop/` | Local desktop companion and PC workspace bridge client with unit tests (`Local-Desktop/tests/`). |
| `Local-Gateway/` | Local security gateway verifying bounded host-PC actions with unit tests (`Local-Gateway/tests/`). |
| `contracts/tetrakis/` | Solidity contract source (`TetrakisToken.sol`), deterministic build artifacts, deployment plans (Base Sepolia / Base Mainnet), and Anvil verification tests. |
| `packages/crypto-core/` | Shared cryptographic proof-of-execution (`MerkleExecutionTree`), Hardhat contract tests, and typed contract factories. |
| `docs/` | Public-safe architecture, legal, and handbook documentation (`docs/SINGLE-REPO-ARCHITECTURE.md`, `docs/LIVE-BINDING-PARITY.md`, `docs/trinity-handbook/`). Sensitive operational dumps and private drafts are excluded from Git via `.gitignore`. |

---

## 2. Unified Verification Commands

Run the relevant verification commands from the repository root (`c:\trinity\Trinity-antigravity-main`) before every commit or deployment:

| Scope | Command | Expected Gate |
| --- | --- | --- |
| Primary `trinity` Worker build (dry-run) | `npm --prefix Trinity run build` | Exit `0` |
| Primary `trinity` full test suite | `npm --prefix Trinity test` | Exit `0` (`0` fail) |
| Unified D1 commerce & governance suite | `node --test Trinity/tests/rebuild-commerce-core.test.mjs` | Exit `0` |
| V2 Core Rebirth package tests (workerd + Miniflare D1) | `npm --prefix packages/trinity-v2 test` | Exit `0` (`58/58` pass) |
| V2 78-Worker topology & binding graph check | `npm --prefix packages/trinity-v2 run check:architecture` | Exit `0` (`78` workers, `0` unresolved) |
| Standalone Cron Worker tests | `npm --prefix trinity-cron test` | Exit `0` |
| Discord Bot fail-closed & routing smoke tests | `node --test services/trinity-discord-bot/tests/bot.test.mjs` | Exit `0` |
| Crypto, Tetrakis & Jericho verification suite | `npm run test:crypto` | Exit `0` (`55/55` pass) |
| Docs sync, Local-Desktop, Local-Gateway & verifier checks | `npm run check` | Exit `0` |
| Root Wrangler parity & domain ownership guardrails | `node scripts/sync-root-wrangler.mjs --check` & `node scripts/check-trinity-domain-ownership.mjs` | Exit `0` |
| Secrets Store diagnostics (pre-deploy) | `node Trinity/scripts/secrets-store-doctor.mjs` | Exit `0` |

---

## 3. Staged V2 Core Rebirth Roadmap

Production (`auru.space`) and staging (`auru.dev`) remain strictly isolated across D1, KV, R2, Vectorize, and Secrets Store bindings. No live cutover occurs without verified receipts and explicit owner approval.

### Stage 0 — Local Single-Repo Verification (Current)
- Consolidate all V2 Workers, libraries, specs, and tests under `packages/trinity-v2/` and additive runtime modules under `Trinity/src/lib/` + `Trinity/migrations/0069..0070`.
- Require 100% green local execution across `packages/trinity-v2`, `Trinity`, `trinity-cron`, `services/trinity-discord-bot`, `Jericho-Worker`, `contracts/tetrakis`, and `packages/crypto-core`.

### Stage 1 — Isolated Staging Deployment on `auru.dev` (`trinity-staging`)
- Deploy V2 adapters behind feature flags to `trinity-staging` (`Trinity/wrangler.staging.jsonc`), backed exclusively by staging D1 (`trinity-development`), staging KV, staging R2, and staging Secrets Store entries (`INTERNAL_SIGNING_SECRET`, `SESSION_SIGNING_SECRET`, `BRIDGE_HMAC_SECRET`).
- Preserve existing authenticated `/chat` and `/api/chat` wire contracts verbatim:
  - Fast-edge hits return `application/json` (`{ reply, mode: "fast-edge", route: "fast-edge-sub10ms", timestamp }`).
  - Standard chat inference streams `text/event-stream` (SSE) with anti-spam rate-limit headers.
  - Never repoint `CORE`, `CORE_SERVICE`, `CHAT_INFERENCE_SERVICE`, or `AI_INFERENCE_SERVICE` directly to internal `/internal/execute` handlers as a shortcut.
- Execute a real end-to-end verification trace on `auru.dev` covering:
  1. Authenticated `/chat` and `/api/chat` JSON + SSE responses.
  2. Atomic D1 quota enforcement (`owner:basterix` at `0` credits vs synthetic staging tenant stopping at quota limit).
  3. Signed payment webhook idempotency (`UNIQUE(provider, external_event_id)`).
  4. Truth Policy 2.1 blocking unverified payment/deploy/token claims without false positives on honest responses.
  5. Cloud tool availability while PC Bridge is offline (`BRIDGE_EXECUTION_ENABLED="false"` by default).

### Stage 2 — Owner-Approved Production Cutover on `auru.space` (`trinity`)
- Only after Stage 1 staging receipts pass with zero regressions and owner Ivan Sabo (Basterix) grants explicit approval:
  - Run pre-deploy verification (`secrets:doctor`, `sync-root-wrangler --check`, `check-trinity-domain-ownership`, full CI).
  - Deploy `trinity` (`Trinity/wrangler.jsonc`) with a recorded commit tag and live `/health` + `/ready` + authenticated `/chat` verification receipts.
- **Verified Production Rollback Anchor:**
  - Known-good production Worker version ID on `trinity` (`auru.space`): `3233a356-0c3b-4abe-b93e-1d4211583f2b`.
  - If any post-cutover health, readiness, or `/chat` SSE regression occurs, immediately roll back `trinity` to `3233a356-0c3b-4abe-b93e-1d4211583f2b` via Cloudflare Workers version rollback (`wrangler rollback 3233a356-0c3b-4abe-b93e-1d4211583f2b --config Trinity/wrangler.jsonc`) before diagnosing.
