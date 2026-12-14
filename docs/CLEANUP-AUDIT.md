# Repository Cleanup Audit (Wave 2 — Single Canonical Trinity)

**Repository:** `uscolective-byte/Trinity-antigravity` (on top of commit `567aa75`)  
**Policy:** Truth Policy 2.1 — every deleted file below was independently verified via repository-wide reference scans to have zero imports or runtime/test/CI dependencies across `tests/`, `Trinity/tests/`, `.github/workflows/*.yml`, `package.json`, `scripts/sync-release-docs.mjs`, `scripts/check-trinity-domain-ownership.mjs`, `scripts/lib/worker-deployments.mjs`, and active deployed Cloudflare Workers.

---

## 1. Summary

- **Deleted files:** `64`
- **Removed empty directories:** `2` (`Archive/cloudflare-exports/`, `Trinity/workspace/verification/`)
- **Modified support files:** `2` (`.gitignore` hardened with `**/.mcp.json.backup-*`; `Archive/README.md` updated in English)
- **Touched protected/peer-owned paths:** `0` (`Trinity/src/*`, `Trinity/migrations/*`, `Trinity/tests/*`, `Trinity/docs/rebuild/*`, and `Trinity-Rebuild` left completely untouched)

---

## 2. Deleted Files & Canonical Replacements

### 2.1 Duplicate Sub-Worker `wrangler.toml` Configs (25 files)

Flagged in `docs/LIVE-BINDING-PARITY.md` (Section 4.2). Each Worker had a duplicate root `wrangler.toml` that was completely unreferenced by `scripts/lib/worker-deployments.mjs`, `scripts/deploy-all-workers.mjs`, `scripts/test-all-workers-build.mjs`, `.github/workflows/`, and all tests. Each directory's `src/index.ts` was preserved where required by `tests/adversarial-m3-aura.test.mjs` and `tests/test-health.mjs`.

| Deleted Duplicate Config | Reason | Single Canonical Path |
|---|---|---|
| `aura_analyzer/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_analyzer.jsonc` |
| `aura_architect/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_architect.jsonc` |
| `aura_codegen/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_codegen.jsonc` |
| `aura_deployer/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_deployer.jsonc` |
| `aura_evolver/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_evolver.jsonc` |
| `aura_memory/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_memory.jsonc` |
| `aura_optimizer/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_optimizer.jsonc` |
| `aura_planner/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_planner.jsonc` |
| `aura_sentinel/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_sentinel.jsonc` |
| `aura_tester/wrangler.toml` | Duplicate unreferenced AURA config | `Trinity/workers/aura/aura_tester.jsonc` |
| `trinity-core/wrangler.toml` | Duplicate unreferenced Core config | `Trinity/workers/trinity/trinity-core.jsonc` |
| `trinity-builder/wrangler.toml` | Duplicate unreferenced Core config | `Trinity/workers/trinity/trinity-builder.jsonc` |
| `trinity-dispatcher/wrangler.toml` | Duplicate unreferenced Core config | `Trinity/workers/trinity/trinity-dispatcher.jsonc` |
| `trinity-connectors/wrangler.toml` | Duplicate unreferenced Core config | `Trinity/workers/trinity/trinity-connectors.jsonc` |
| `trinity-guardian/wrangler.toml` | Duplicate unreferenced Core config | `Trinity/workers/trinity/trinity-guardian.jsonc` |
| `trinity-memory/wrangler.toml` | Duplicate unreferenced Core config | `Trinity/workers/trinity/trinity-memory.jsonc` |
| `trinity-sentinel/wrangler.toml` | Duplicate unreferenced Core config | `Trinity/workers/trinity/trinity-sentinel.jsonc` |
| `trinity-skills/wrangler.toml` | Duplicate unreferenced Core config | `Trinity/workers/trinity/trinity-skills.jsonc` |
| `trinity-audit/wrangler.toml` | Duplicate unreferenced Standalone config | `Audit-Worker/wrangler.jsonc` |
| `trinity-capacity/wrangler.toml` | Duplicate unreferenced Standalone config | `Capacity-Worker/wrangler.jsonc` |
| `trinity-integrations/wrangler.toml` | Duplicate unreferenced Standalone config | `Integrations-Worker/wrangler.jsonc` |
| `trinity-knowledge/wrangler.toml` | Duplicate unreferenced Standalone config | `Knowledge-Worker/wrangler.jsonc` |
| `trinity-pc-bridge/wrangler.toml` | Duplicate unreferenced Standalone config | `PC-Bridge-Worker/wrangler.jsonc` |
| `trinity-chat-inference/wrangler.toml` | Duplicate unreferenced Auxiliary config | `Trinity/wrangler.chat.jsonc` |
| `trinity-ops/wrangler.toml` | Duplicate unreferenced Auxiliary config | `Trinity/wrangler.ops.jsonc` |

### 2.2 Dead Archive Raw Multipart Exports (`Archive/cloudflare-exports/`, 6 files)

Explicitly documented in `Archive/README.md` as non-executable raw Cloudflare multipart dumps that are not build inputs and had zero references across the repository.

- `Archive/cloudflare-exports/trinity-core.multipart.txt` -> Canonical: `Trinity/services/core.js`
- `Archive/cloudflare-exports/trinity-dispatcher.multipart.txt` -> Canonical: `Trinity/services/dispatcher.js`
- `Archive/cloudflare-exports/trinity-guardian.multipart.txt` -> Canonical: `Trinity/services/guardian.js`
- `Archive/cloudflare-exports/trinity-memory.multipart.txt` -> Canonical: `Trinity/services/memory.js`
- `Archive/cloudflare-exports/trinity-sentinel.multipart.txt` -> Canonical: `Trinity/services/sentinel.js`
- `Archive/cloudflare-exports/trinity-skills.multipart.txt` -> Canonical: `Trinity/services/skills.js`

### 2.3 Stray Tracked MCP Backup Files (`Local-Desktop/`, 3 files)

`.gitignore` ignored `**/.mcp.json` but did not match timestamp/hash-suffixed `.mcp.json.backup-*` files. Removed from the tree and added `**/.mcp.json.backup-*` to `.gitignore`.

- `Local-Desktop/.mcp.json.backup-0fa186863f824ce2b7e7e364ade363f2`
- `Local-Desktop/.mcp.json.backup-8d0806d3c67e46e182d3fbf1a17b0e11`
- `Local-Desktop/.mcp.json.backup-bb8d38bad6764faeb9717f2fe05e9b16`
- Canonical MCP configuration remains local-only untracked `.mcp.json` (gitignored).

### 2.4 Stray Root Artifacts (2 files)

- `Untitled-1.txt` — Unrelated Vue/Pinia AI prompt template accidentally committed in `fde2446`; zero code/test references.
- `ARCHITECTURE.pdf` — Stale binary PDF export with zero references; single canonical editable source is `ARCHITECTURE.md` (and unified rebuild blueprint in `Trinity/docs/rebuild/fleet-blueprint.md`).

### 2.5 Dead One-Off Historical Patch & Claim Scripts in `scripts/` (18 files)

All 18 files were single-use historical source-patching, claim-registration, or unsafe helper scripts with zero references across tests, workflows, `package.json`, or runtime code:

- `scripts/apply-app-hub.mjs` — Completed historical UI patch (canonical UI lives directly in `Trinity/public/`).
- `scripts/apply-multimedia-voice-desktop.mjs` — Completed historical Desktop patch (canonical source in `Local-Desktop/`).
- `scripts/apply-multimedia-voice-trinity.mjs` — Completed historical Trinity voice patch (canonical source in `Trinity/src/` & `Trinity/public/`).
- `scripts/apply-plus-menu-desktop.mjs` — Completed historical Desktop menu patch (canonical source in `Local-Desktop/`).
- `scripts/apply-plus-menu-trinity.mjs` — Completed historical Trinity menu patch (canonical source in `Trinity/public/`).
- `scripts/auto_inject_keys.py.py` — Dead double-extension host-filesystem key scanner; superseded by Cloudflare Secrets Store (`Trinity/scripts/secrets-store-doctor.mjs`).
- `scripts/close-plus-menu-claim.mjs` — Obsolete one-off claim script (ceremonial CLAIM workflow retired per `AGENTS.md`).
- `scripts/close-voice-claim.mjs` — Obsolete one-off claim script (ceremonial CLAIM workflow retired per `AGENTS.md`).
- `scripts/fix-chat-regex.mjs` — Completed one-off regex patch (canonical source in `Trinity/src/`).
- `scripts/fix-mcp-syntax.mjs` — Completed one-off syntax patch (canonical source in `Trinity/src/mcp.js`).
- `scripts/harden-mcp-actions.mjs` — Completed one-off MCP patch (canonical source in `Trinity/src/mcp.js`).
- `scripts/patch-app-hub.mjs` — Completed one-off UI patch (canonical source in `Trinity/public/`).
- `scripts/patch-copilot-share-link.mjs` — Completed one-off connector patch (canonical source in `Trinity/src/`).
- `scripts/patch-microsoft-connector.mjs` — Completed one-off connector patch (canonical source in `Trinity/src/`).
- `scripts/register-plus-menu-claim.mjs` — Obsolete one-off claim script.
- `scripts/register-voice-claim.mjs` — Obsolete one-off claim script.
- `scripts/sync-jericho-basterix.mjs` — Superseded one-off script that injected the retired founder wallet address (`0x7e17...`); canonical owner wallet (`0xeD9777Ea27f04BBC66b788F540214475EF877135`) is wired cleanly in `Jericho-Worker/`, `Trinity/wrangler.jsonc`, and `services/trinity-treasury/wrangler.jsonc`.
- `scripts/update-team-handoff.mjs` — Obsolete one-off handoff mutation script.

### 2.6 Dead One-Off Historical Patch Scripts in `Trinity/scripts/` (6 files)

Zero references in any code, test, workflow, or `package.json` script (two explicitly self-exited with `process.exit(1)` as disabled legacy patches):

- `Trinity/scripts/apply-power-upgrades.cjs` — Completed historical patch (canonical source in `Trinity/services/core.js`).
- `Trinity/scripts/fix-truth-and-simulation.cjs` — Completed historical patch (canonical source in `Trinity/src/engine.js`).
- `Trinity/scripts/integrate-value-engine.mjs` — Self-disabled historical migration (`process.exit(1)`); canonical source is `Trinity/src/crypto-value-engine.js`.
- `Trinity/scripts/patch-crypto-ui.mjs` — Self-disabled historical UI patch (`process.exit(1)`); canonical UI lives in `Trinity/public/`.
- `Trinity/scripts/update-github-capabilities.cjs` — Completed historical patch (canonical source in `Trinity/src/external-integrations.js`).
- `Trinity/scripts/update-vault-secrets.cjs` — Completed historical patch (canonical source in `Trinity/src/secret-vault.js`).

### 2.7 Temporary Codex Autofix & Tool-Proof Scratch Files (`Trinity/workspace/`, 4 files)

One-off timestamped scratch scripts/proof output from November 2026 with zero external code, test, or CI references:

- `Trinity/workspace/scripts/codex-autofix-1795034054302-add.mjs`
- `Trinity/workspace/scripts/codex-autofix-1795034054302-test.mjs`
- `Trinity/workspace/scripts/codex-tool-proof-1795032031954.mjs`
- `Trinity/workspace/verification/codex-tool-proof-20261121.txt`

---

## 3. Intentionally Preserved Paths (Active References Confirmed)

The following legacy/auxiliary paths were audited and **intentionally kept** because active tests, workflows, or scripts directly depend on them:

- `Archive/legacy-templates/*` and root `aura_*/src/index.ts`, `trinity-*/src/index.ts` — Directly asserted by `tests/adversarial-m3-aura.test.mjs`, `tests/test-health.mjs`, and `scripts/lib/worker-deployments.mjs`.
- `packages/trinity-guardian/` — Directly tested by `scripts/run-all-tests.mjs` and `Trinity/tests/guardian-package.test.mjs` and watched by `.github/workflows/webpack.yml`.
- `Trinity/wrangler.integrations.jsonc`, `Trinity/wrangler.knowledge.jsonc`, `Auru-Dev-Worker/wrangler.jsonc` — Directly checked by `.github/workflows/integrations-check.yml`, `scripts/project-pipeline.mjs`, and `scripts/check-trinity-domain-ownership.mjs`.
- `vercel.json` — Directly validated by `.github/workflows/vercel-deploy.yml` and `Trinity/tests/vercel-integration.test.mjs`.
- `Start-PC-Bridge-7777.cmd`, `Start-Trinity-PC-Bridge.ps1`, `stav-projektu.json`, `SYNC-BUILD.ps1`, `PRISLUB_TRINITY.txt`, `TRINITY_LEDGER.md`, `OTVORIT-TRINITY.cmd`, `TRINITY-COMMAND-CENTER.cmd`, `system-bridge.js` — Directly referenced by `package.json`, `Trinity/public/`, `Trinity/src/`, `Trinity/tests/`, or active operational scripts.
- `contracts/tetrakis/scripts/patch-*.mjs` — Left untouched to respect strict ownership boundaries (outside config/cleanup scope).
