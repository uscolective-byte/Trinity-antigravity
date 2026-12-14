# Live Cloudflare Binding Parity & Configuration Harmonization Report

**Repository:** `uscolective-byte/Trinity-antigravity` (base commit `f9dd527`)  
**Cloudflare Account:** `Basterix31` (`b60342e5e52f5646fbd4e913bb409334`)  
**Inspection Mode:** Read-only Cloudflare API metadata snapshot (`GET` only; zero mutations, zero deployments, zero secret values accessed or printed)  
**Policy:** Truth Policy 2.1 — all live counts and resource IDs below are backed by direct read-only Cloudflare API inspection against account `Basterix31`.

---

## 1. Executive Summary

Before this harmonization pass, deploying the production Worker `trinity` (`auru.space`) from `Trinity/wrangler.jsonc` carried two high-severity configuration hazards:

1. **Silent loss of 18 active live service bindings:** Live `trinity` had **59** active `service` bindings, whereas `Trinity/wrangler.jsonc` declared only 41 of those 59 (plus 4 undeployed `PC_BRIDGE_*` targets). Deploying without harmonization would have dropped 18 active production service bindings (`TREASURY_SERVICE`, `PUBLIC_ENTRY_SERVICE`, `TRUTH_VERIFIER_SERVICE`, `MORHFEUS_SERVICE`, `HEALTH_SERVICE`, `TOOLS_SERVICE`, `HUSTLE_*_SERVICE`, etc.).
2. **Non-existent phantom resource IDs blocking deploys:** `Trinity/wrangler.jsonc` referenced two different non-existent `PC_STATE` KV namespace IDs (`a9c7be57d9864514a7f3f3a64e0946f7` at top-level, `7eb48d414296418f9c60d87f8c602956` in `env.production`), `Trinity/wrangler.staging.jsonc` referenced a third non-existent `PC_STATE` KV ID (`7335f27a99574fe097010cec9c602cb6`), and `env.production` plus `Trinity/wrangler.integrations.jsonc` referenced non-existent D1 database bindings named `trinity_basterix` (`39be1f38-f710-4df4-9202-5bdbb8febf57` and `ba94b9f2-5376-4ef8-92c4-7035df7cacb7`). None of those resources exist in account `Basterix31`.
3. **Dead tracked build output breaking Windows worktrees:** Commit `fde2446` accidentally committed 176 files under `.cloudflare/` (175 generated `vinext` bundle/asset artifacts under `.cloudflare/output/v1/` with relative paths up to 161 characters that exceed Windows `MAX_PATH` inside nested worktrees, plus `.cloudflare/types/index.d.ts`), along with two unreferenced `vinext` configs (`cloudflare.config.ts` and `vite.config.ts`) importing packages absent from `package.json`.

All of these hazards have been cleaned and harmonized in repository configuration without touching live Cloudflare resources.

---

## 2. Live Cloudflare Account Snapshot (`Basterix31`)

- **Total live Workers:** `78`
- **Production Worker `trinity` total live bindings:** `153`
  - `59` `service` bindings
  - `35` per-Worker `secret_text` bindings (metadata names only; values never read)
  - `1` `secrets_store_secret` binding (`OLLAMA_SECRET` -> store `5ba06ba934c343fa8c0dc5454ce67038`, secret `ollama`, active, scopes include `workers`)
  - `37` `plain_text` environment variables
  - `21` state and platform bindings: `4` D1 (`DB`, `TRINITY_D1`, `rea`, `TAP_DB`), `3` KV (`Mastermind`, `TRINITY_KV`, `TRINITY_KV_PROD`), `4` R2 (`ARTIFACTS`, `TRINITY_STORAGE`, `R2`, `TAP_ARTIFACTS`), `2` Vectorize (`VECTORIZE`, `AURA_MEMORY_VECTOR`), `3` Durable Objects (`Brain`, `CHAT_AGENT`, `GUARDIAN_AGENT`), `1` Workflow (`OPS_WORKFLOW`), `1` Workers AI (`AI`), `1` Browser Rendering (`BROWSER`), `1` Worker Loader (`hustleee`), `1` Version Metadata (`CF_VERSION_METADATA`)
- **Production `PC_STATE` KV binding:** `hasPcStateBinding: false` (no `PC_STATE` KV namespace exists anywhere in account `Basterix31`)
- **Staging Worker `trinity-staging`:** Exists live (`37` bindings, fully isolated D1/KV/R2/Vectorize resources; also has no `PC_STATE` KV binding)

### Custom Domain Ownership (Live vs. Repository)

| Custom Domain | Live Target Worker | Zone | Repository Config Target | Parity Status |
|---|---|---|---|---|
| `auru.space` | `trinity` | `auru.space` | `Trinity/wrangler.jsonc` (`trinity`) | Aligned |
| `auru.dev` | `auru-dev-holding` | `auru.dev` | `Trinity/wrangler.staging.jsonc` (`trinity-staging`) | Pending staging cutover (see Section 6) |
| `public.auru.space` | `trinity-public-entry` | `auru.space` | No repo Wrangler config (live-only Worker) | Documented |
| `browser.auru.space` | `trinity-browser` | `auru.space` | No repo Wrangler config (live-only Worker) | Documented |
| `jericho123.auru.space` | `jericho123` | `auru.space` | `Jericho-Worker/wrangler.jsonc` (`jericho123`) | Aligned |

---

## 3. Exact Live-vs-Repo Binding Diff (`trinity`)

### 3.1 Summary Matrix

| Binding Category | Live `trinity` | Repo Before (`Trinity/wrangler.jsonc` top-level) | Repo After (`Trinity/wrangler.jsonc` top-level & `env.production`) | Notes |
|---|---:|---:|---:|---|
| `service` | 59 | 45 (41 live + 4 undeployed PC bridge) | **63** (all **59** live + 4 undeployed PC bridge) | 18 live-only bindings added; 0 live bindings dropped |
| `d1_databases` | 4 | 4 (top-level) / 5 (`env.production` had phantom `trinity_basterix`) | **4** (`DB`, `TRINITY_D1`, `rea`, `TAP_DB`) | Phantom `trinity_basterix` removed from `env.production` |
| `kv_namespaces` | 3 | 4 (included fake `PC_STATE` IDs) | **3** (`Mastermind`, `TRINITY_KV`, `TRINITY_KV_PROD`) | Non-existent `PC_STATE` IDs removed until provisioned |
| `r2_buckets` | 4 | 4 | **4** (`ARTIFACTS`, `TRINITY_STORAGE`, `R2`, `TAP_ARTIFACTS`) | Exact parity |
| `vectorize` | 2 | 2 | **2** (`VECTORIZE`, `AURA_MEMORY_VECTOR`) | Exact parity |
| `durable_objects` | 3 | 3 | **3** (`Brain`, `CHAT_AGENT`, `GUARDIAN_AGENT`) | Exact parity |
| `workflows` | 1 | 1 | **1** (`OPS_WORKFLOW` -> `trinity-operations`) | Exact parity |
| `ai` / `browser` / `worker_loaders` / `version_metadata` | 4 | 4 (top-level) / 2 (`env.production` missed `BROWSER`, `hustleee`) | **4** in both top-level and `env.production` | Drift eliminated |
| `secrets_store_secrets` | 1 | 1 (`OLLAMA_SECRET`) | **1** (`OLLAMA_SECRET`) | Exact parity; store `5ba06ba934c343fa8c0dc5454ce67038` |
| `secret_text` (Worker secrets) | 35 | 0 (managed out-of-band, never in Git) | **0** in Git (preserved by Wrangler) | Never commit secret values into `wrangler.jsonc` |
| `plain_text` (`vars`) | 37 | 37 (top-level) / 34 (`env.production`) | **40** in both top-level and `env.production` | +3 public EVM owner wallet vars coordinated with `wallet-linker` |

### 3.2 18 Active Live Service Bindings Harmonized into `Trinity/wrangler.jsonc`

All 18 target Workers were verified to exist in account `Basterix31` and are actively bound on live `trinity`. All 18 were added to both top-level `services` and `env.production.services` in `Trinity/wrangler.jsonc` (and mirrored to root `wrangler.jsonc`):

| Binding | Target Worker Service | Live Target Exists |
|---|---|---|
| `AURU_DEV_HOLDING_SERVICE` | `auru-dev-holding` | Yes |
| `DEV_NEXT_SERVICE` | `trinity-dev-next` | Yes |
| `HEALTH_SERVICE` | `trinity-health` | Yes |
| `HUSTLE_COMMS_SERVICE` | `trinity-hustle-comms-production` | Yes |
| `HUSTLE_LEDGER_SERVICE` | `trinity-hustle-ledger-production` | Yes |
| `HUSTLE_MEMORY_SERVICE` | `trinity-hustle-memory-production` | Yes |
| `HUSTLE_PRODUCT_SERVICE` | `trinity-hustle-product-production` | Yes |
| `HUSTLE_QUALITY_SERVICE` | `trinity-hustle-quality-production` | Yes |
| `HUSTLE_SCOUT_SERVICE` | `trinity-hustle-scout` | Yes |
| `MINIWEB_TRAINING_SERVICE` | `trinity-miniweb-training-20261212` | Yes |
| `MORHFEUS_SERVICE` | `trinity-morhfeus` | Yes |
| `PUBLIC_ENTRY_SERVICE` | `trinity-public-entry` | Yes |
| `TOOLS_SERVICE` | `trinity-tools` | Yes |
| `TRAINING_INBOUND_SERVICE` | `trinity-company-training-inbound` | Yes |
| `TRAINING_PROOF_SERVICE` | `auru-dev-training-proof` | Yes |
| `TREASURY_SERVICE` | `trinity-treasury` | Yes |
| `TRINITY_BRIDGE_SERVICE` | `trinity-bridge` | Yes |
| `TRUTH_VERIFIER_SERVICE` | `trinityguardiantruthverifierworker` | Yes |

### 3.3 Remaining Intentional Live-vs-Repo Differences

1. **4 Repo-Only PC Bridge Service Bindings (Target Workers Undeployed):**
   - `PC_BRIDGE_SERVICE` -> `trinity-pc-bridge` (not deployed in account `Basterix31`)
   - `PC_BRIDGE_V2` -> `trinity-pc-bridge-v2` (not deployed in account `Basterix31`)
   - `PC_BRIDGE_V3_STATUS` -> `trinity-pc-bridge-v3` (not deployed in account `Basterix31`; required by `scripts/check-trinity-domain-ownership.mjs`)
   - `PC_BRIDGE_V3_SUMMARY` -> `trinity-pc-bridge-v3` (`entrypoint: ProductionBridgeStatus`; not deployed in account `Basterix31`)
   - **Action before next production deploy:** Either deploy `trinity-pc-bridge`, `trinity-pc-bridge-v2`, and `trinity-pc-bridge-v3` first, or explicitly retire these 4 bindings together with an update to `scripts/check-trinity-domain-ownership.mjs`. Wrangler rejects deploying a Worker whose `services` array targets a non-existent script unless that script exists on Cloudflare.
2. **3 New Public Owner EVM Wallet Vars (Pending Next Deploy):**
   - Coordinated with `wallet-linker` for owner public address `0xeD9777Ea27f04BBC66b788F540214475EF877135` (zero secrets, zero private keys; `TTK_CONTRACT_ADDRESS` and `TTK_CHAIN_ID` intentionally remain unset so Tetrakis payments fail closed until verified on-chain deployment):
     - `TRINITY_OWNER_EVM_WALLET = "0xeD9777Ea27f04BBC66b788F540214475EF877135"` (`Trinity/wrangler.jsonc`, `wrangler.jsonc`, `services/trinity-treasury/wrangler.jsonc`)
     - `TRINITY_OWNER_EVM_NETWORK = "base"` (`Trinity/wrangler.jsonc`, `wrangler.jsonc`)
     - `TTK_PAYMENT_RECIPIENT = "0xeD9777Ea27f04BBC66b788F540214475EF877135"` (`Trinity/wrangler.jsonc`, `wrangler.jsonc`, `services/trinity-treasury/wrangler.jsonc`)
3. **1 Minor `plain_text` Var Drift:**
   - `GOOGLE_OWNER_RECOVERY_EMAIL`: live `trinity` currently has `"saboivan2008@gmail.com"`; repository has `"saboivan2008@gmail.com,uscolective@gmail.com"` (now harmonized across top-level and `env.production`).
4. **35 Per-Worker `secret_text` Bindings (Live-Only by Design):**
   - `Bridge_key`, `BRIDGE_SHARED_SECRET`, `CF_API_TOKEN`, `cf_key`, `CLOUDFLARE_API_TOKEN`, `copilot`, `docker_login_u_basterix31`, `firecrawl`, `GEMINI_API_KEY`, `GITHUB_TOKEN`, `GOOGLE_CLIENT_SECRET`, `MCP_TOKEN`, `META_APP_SECRET`, `notionaccess`, `NPM`, `OLLAMA_API_KEY`, `OPENAI_API_KEY`, `R2_ACCESS_KEY_ID`, `R2_S3_ENDPOINT`, `R2_SECRET_ACCESS_KEY`, `SOVEREIGN_LEDGER_SECRET_KEY`, `TELEGRAM_ALLOWED_USER_IDS`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TRINITY_BRIDGE_TOKEN`, `TRINITY_DEV_IP`, `TRINITY_DEV_UNTIL`, `TRINITY_DRIVE_PICKER_KEY`, `TRINITY_GATEWAY_KEY`, `TRINITY_GITHUB_TOKEN`, `TRINITY_GUARDIAN_PROBE_KEY`, `TRINITY_OPS_KEY`, `TRINITY_ROOT_HASH`, `TRINITY_SESSION_SECRET`, `TRINITY_VAULT_KEY`.
   - These remain out-of-band Cloudflare Worker Secrets and are preserved across deployments (`keep_vars: true`). Audit and prune legacy/unused secret names (`cf_key`, `Bridge_key`, `docker_login_u_basterix31`, `NPM`) separately in the Cloudflare dashboard.

---

## 4. Dead, Obsolete & Duplicate Configurations

### 4.1 Removed or Cleaned in This Change

| Path | Category | Root Cause & Action Taken |
|---|---|---|
| `.cloudflare/output/v1/**` (175 files) | Dead build output (`MAX_PATH` blocker) | Auto-generated `vinext` bundle/asset artifacts committed accidentally in `fde2446` (paths up to 161 chars breaking Windows git worktrees). Deleted from working tree and ignored via `/.cloudflare/` in `.gitignore`. |
| `.cloudflare/types/index.d.ts` | Dead generated type dump (16,929 lines) | Committed in `fde2446`. Added `/.cloudflare/` to `.gitignore`. Note: if an active IDE TypeScript server holds an OS file lock on Windows, run `git rm --cached .cloudflare/types/index.d.ts` during commit to untrack it cleanly. |
| `cloudflare.config.ts` | Dead `vinext` config | Committed in `fde2446`; imports `cf/config` and `@vinext/cloudflare/cache/config` which are not installed in `package.json`. Removed. |
| `vite.config.ts` | Dead `vinext` config | Committed in `fde2446`; imports `vinext` and `@cloudflare/vite-plugin` which are not installed in `package.json` (root app builds via Next.js + `next.config.mjs`). Removed. |
| `Trinity/wrangler.guardian.jsonc` | Obsolete duplicate Worker config | Stale duplicate of canonical `Trinity/workers/trinity/trinity-guardian.jsonc` (`compatibility_date: 2026-10-01`, `workers_dev: true`, unreferenced by `scripts/lib/worker-deployments.mjs` or any test/CI workflow). Removed. |
| `Trinity/wrangler.jsonc` (`PC_STATE`, `env.production.d1_databases[trinity_basterix]`) | Non-existent resource bindings | Removed fake KV IDs (`a9c7be57d9864514a7f3f3a64e0946f7`, `7eb48d414296418f9c60d87f8c602956`) and phantom D1 (`39be1f38-f710-4df4-9202-5bdbb8febf57`). Harmonized `env.production` with top-level and mirrored to root `wrangler.jsonc`. |
| `Trinity/wrangler.staging.jsonc` (`PC_STATE`) | Non-existent KV binding | Removed non-existent `PC_STATE` KV ID (`7335f27a99574fe097010cec9c602cb6`); all remaining staging D1/KV/R2/Vectorize/Service bindings verified to exist live and remain 100% isolated from production. |
| `Trinity/wrangler.integrations.jsonc` (`trinity_basterix`) | Non-existent D1 binding | Removed phantom D1 `trinity_basterix` (`ba94b9f2-5376-4ef8-92c4-7035df7cacb7`). |

### 4.2 Flagged for Controlled Follow-Up (Preserved to Avoid Breaking Existing Tests/Workflows)

1. **Duplicate Sub-Worker Wrangler Configs (24 Worker Names with Multiple Configs):**
   - `aura_analyzer` .. `aura_tester` (10 Workers): duplicated between canonical `Trinity/workers/aura/*.jsonc` (used by `scripts/lib/worker-deployments.mjs`) and root `aura_*/wrangler.toml`.
   - `trinity-core`, `trinity-builder`, `trinity-dispatcher`, `trinity-connectors`, `trinity-guardian`, `trinity-memory`, `trinity-sentinel`, `trinity-skills` (8 Workers): duplicated between canonical `Trinity/workers/trinity/*.jsonc` and root `trinity-*/wrangler.toml`.
   - `trinity-audit`, `trinity-capacity`, `trinity-integrations`, `trinity-knowledge`, `trinity-pc-bridge` (5 Workers): duplicated between canonical `*-Worker/wrangler.jsonc` and root `trinity-*/wrangler.toml`.
   - `trinity-chat-inference` and `trinity-ops` (2 Workers): duplicated between canonical `Trinity/wrangler.{chat,ops}.jsonc` and root `trinity-{chat-inference,ops}/wrangler.toml`.
   - `packages/trinity-guardian/wrangler.toml`: third active config for `trinity-guardian` (referenced by `scripts/run-all-tests.mjs` and `Trinity/tests/guardian-package.test.mjs`; also contains a plaintext `ALERT_PHONE` var that should be moved to a Worker secret if deployed).
   - **Recommendation:** Consolidate each Worker to a single canonical manifest in `scripts/lib/worker-deployments.mjs` and archive/remove the unreferenced root `wrangler.toml` duplicates in a dedicated cleanup PR after updating `missions/ai-reports/wrangler-dryrun-matrix-*` and any root package scripts.
2. **Build-Preview & Unmatched Configs:**
   - `Trinity/wrangler.integrations.jsonc` (`trinity-integrations-build-preview`) and `Trinity/wrangler.knowledge.jsonc` (`trinity-knowledge-build-preview`) — kept because `.github/workflows/integrations-check.yml`, `scripts/project-pipeline.mjs`, and `scripts/check-trinity-domain-ownership.mjs` reference them.
   - `Auru-Dev-Worker/wrangler.jsonc` (`auru-dev`) — kept because `scripts/check-trinity-domain-ownership.mjs` checks it; live holding Worker is `auru-dev-holding`.
   - `Trinity/wrangler.hustle-{outreach,planner,reviewer}.jsonc` — production Worker names do not exist live yet (only `-staging` variants exist live).
   - `Archive/legacy-templates/*/wrangler.toml` (10 starter templates) — kept because `scripts/lib/worker-deployments.mjs` and `tests/adversarial-m3-aura.test.mjs` reference them; consider removing from `AUXILIARY_WORKERS` once retired.
3. **Non-Wrangler Stale Repository Artifacts (Out of Scope for Config-Only Cleanup):**
   - `Untitled-1.txt` (root): unrelated Vue/Pinia prompt template committed in `fde2446`.
   - Three orphaned gitlinks (`160000` entries without `.gitmodules`): `Local-Gateway/ops-center`, `trinity-handoff-gemini`, `trinity-hustle-os`.
   - `.github/workflows/jekyll-docker.yml`: legacy Jekyll build workflow (referenced by a guardrail test in `Trinity/tests/e2e-trinity-release.test.mjs` line 2086).

---

## 5. Exact `PC_STATE` KV Provisioning & Rollout Runbook

Account `Basterix31` currently has **no** `PC_STATE` KV namespace for either staging or production (`hasPcStateBinding: false`). Follow these steps in order when ready to enable persistent `PC_STATE` KV storage:

### Step 1: Provision Distinct Isolated KV Namespaces (Owner-Approved)

```powershell
# 1. Create the staging namespace (never share with production)
npx --prefix Trinity wrangler kv namespace create PC_STATE_STAGING

# 2. Create the production namespace
npx --prefix Trinity wrangler kv namespace create PC_STATE_PRODUCTION
```

Record the two distinct 32-character hexadecimal namespace IDs returned by Cloudflare (`<STAGING_PC_STATE_ID>` and `<PROD_PC_STATE_ID>`).

### Step 2: Wire Real IDs into Repository Wrangler Configs

1. In `Trinity/wrangler.staging.jsonc`, add under `kv_namespaces`:
   ```json
   {
     "binding": "PC_STATE",
     "id": "<STAGING_PC_STATE_ID>"
   }
   ```
2. In `Trinity/wrangler.jsonc`, add under **both** top-level `kv_namespaces` and `env.production.kv_namespaces`:
   ```json
   {
     "binding": "PC_STATE",
     "id": "<PROD_PC_STATE_ID>"
   }
   ```
3. Synchronize root `wrangler.jsonc`:
   ```powershell
   node scripts/sync-root-wrangler.mjs
   ```

### Step 3: Verify Isolation & Build Before Any Deploy

```powershell
node scripts/sync-root-wrangler.mjs --check
node scripts/check-trinity-domain-ownership.mjs
node Trinity/scripts/cloudflare-env-audit.mjs --strict
npm --prefix Trinity run secrets:test
npm --prefix Trinity run build
```

### Step 4: Roll Out to Staging First, Then Production

1. Deploy `trinity-staging` with `Trinity/wrangler.staging.jsonc` and verify `PC_STATE` binding appears in live staging settings and `/ready` / bridge status endpoints report `hasPcStateBinding: true`.
2. Deploy production `trinity` only via the governed release path (`.github/workflows/self-deploy.yml` with `deploy_production=true` and exact 40-char `expected_commit_sha`, or owner-approved `npm --prefix Trinity run deploy:prod` after resolving the 4 undeployed `PC_BRIDGE_*` service targets).
3. Verify post-deploy live read-only status (`hasPcStateBinding: true`) and confirm `PC_STATE_STAGING` and `PC_STATE_PRODUCTION` remain distinct namespace IDs.

---

## 6. Exact `auru.dev` Staging Cutover Rollout Runbook

Currently on Cloudflare:
- `auru.dev` Custom Domain is attached to **`auru-dev-holding`**.
- Worker **`trinity-staging`** already exists live with 37 isolated bindings (`trinity-development` D1, `trinity-staging-state` KV, `trinity-staging-artifacts` R2, `trinity-vector-index-staging` and `aura-memory-staging` Vectorize, `trinity-hustle-staging` and `trinity-hustle-os-staging` service bindings).
- Repository `Trinity/wrangler.staging.jsonc` already declares `auru.dev` (`custom_domain: true`), `workers_dev: false`, `preview_urls: false`, and `keep_vars: true`.

### Step 1: Pre-Cutover Verification (Read-Only)

1. Confirm Cloudflare Access policy protects `auru.dev` (do not weaken or remove Access protection before exposing `trinity-staging` on `auru.dev`).
2. Confirm staging D1 migrations are up to date on `trinity-development` (`1cce5249-e044-4c93-868c-0df534a778b5`):
   ```powershell
   npx --prefix Trinity wrangler d1 migrations list DB --remote --config wrangler.staging.jsonc
   ```
3. Run local domain ownership and dry-run bundle checks:
   ```powershell
   node scripts/check-trinity-domain-ownership.mjs
   npx --prefix Trinity wrangler deploy --dry-run --config wrangler.staging.jsonc --outdir Trinity/dist-staging
   ```
4. Verify required staging secrets exist on `trinity-staging` (`TRINITY_GATEWAY_KEY`, plus any staging provider secrets required for staging verification):
   ```powershell
   npx --prefix Trinity wrangler secret list --config wrangler.staging.jsonc
   ```

### Step 2: Detach Holding Custom Domain & Attach `trinity-staging`

1. In Cloudflare Dashboard (**Workers & Pages -> `auru-dev-holding` -> Settings -> Domains & Routes**), remove the `auru.dev` custom domain binding from `auru-dev-holding` (do not delete the `auru-dev-holding` Worker script so rollback remains instant).
2. Apply pending D1 migrations to `trinity-development` if any are listed in Step 1.2:
   ```powershell
   npx --prefix Trinity wrangler d1 migrations apply DB --remote --config wrangler.staging.jsonc
   ```
3. Deploy `trinity-staging` (attaching `auru.dev` custom domain):
   ```powershell
   npx --prefix Trinity wrangler deploy --config wrangler.staging.jsonc
   ```

### Step 3: Post-Cutover Verification

1. Confirm Cloudflare Custom Domains API shows `auru.dev -> trinity-staging` (and `auru.space -> trinity` remains untouched).
2. Confirm `GET https://auru.dev/health` is gated by Cloudflare Access (`HTTP 302` to `*.cloudflareaccess.com`) for unauthenticated requests and returns `HTTP 200` with `environment: "staging"` for authenticated Access sessions.
3. Confirm zero writes reach production D1 (`trinity-v03`), KV (`0b92ed2717d742daa860f1827797297f`), or R2 (`trinity-artifacts`).

### Step 4: Instant Rollback Procedure

If staging exhibits any unexpected behavior:
1. Remove the `auru.dev` custom domain from `trinity-staging`.
2. Re-attach `auru.dev` to `auru-dev-holding` in Cloudflare Dashboard (**Workers & Pages -> `auru-dev-holding` -> Settings -> Domains & Routes**).
3. Production (`auru.space -> trinity`) is never affected because staging shares zero mutable resources with production.
