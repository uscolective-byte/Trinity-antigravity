# Trinity Archive

This directory holds archived compatibility templates required by legacy health-probe tests (`tests/adversarial-m3-aura.test.mjs` and `tests/test-health.mjs`).

- `legacy-templates/`: Retained only for existing worker-entrypoint health-contract tests until those templates are retired from `scripts/lib/worker-deployments.mjs`.
- `cloudflare-exports/`: Removed (six non-executable raw Cloudflare multipart dumps; canonical sources live in `Trinity/services/`, and historical exports remain in Git history).
- Canonical production Worker: `Trinity/src/index.js` with `Trinity/wrangler.jsonc` (mirrored to root `wrangler.jsonc` via `node scripts/sync-root-wrangler.mjs`).
