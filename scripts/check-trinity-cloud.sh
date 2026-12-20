#!/usr/bin/env bash
# Validate and bundle the current cloud rebuild; never upload or deploy.
set -euo pipefail

root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"
wrangler="${TRINITY_WRANGLER:-$root/Trinity/node_modules/wrangler/bin/wrangler.js}"
if [[ ! -f "$wrangler" ]]; then
  printf '%s\n' 'Install locked dependencies in Trinity/ before running this check.' >&2
  exit 1
fi

workspace="$(mktemp -d)"
trap 'rm -rf -- "$workspace"' EXIT
export HOME="$workspace/home" XDG_CONFIG_HOME="$workspace/config"
export CI=1 WRANGLER_SEND_METRICS=false
mkdir -p -- "$HOME" "$XDG_CONFIG_HOME"
node Trinity/scripts/check-rebuild-dependencies.mjs
node scripts/check-trinity-domain-ownership.mjs
node --test --test-timeout=20000 \
  tests/root-wrangler-entrypoint.test.mjs \
  Trinity/tests/{main-core-routing,main-classic-recovery,workspace-draft-recovery,omni-core-chat,core-worker,chat-inference,github-public-commit-reader,signal-room,rebuild-tool-check,trinity-voice}.test.mjs \
  Trinity/tests/rebuild-{access,bridge-status,hustle-draft,deploy-targets,entry,handbook,mobile,wallet,ops-tickets,private-note,web-builder,tools,github-draft-pr,github-writer,github-approval}.test.mjs \
  packages/trinity-v2/test/*.test.mjs PC-Bridge-V3/*.test.mjs

for target in stage portal; do
  node "$wrangler" deploy --dry-run --config "Trinity/wrangler.rebuild-$target.jsonc" --outdir "$workspace/$target"
  test -s "$workspace/$target/index.rebuild.js"
  printf '%s\n' "Worker bundle verified: $target (not deployed)"
done

if [[ -n "${TRINITY_BUNDLE_OUT:-}" ]]; then
  cmp -- "$workspace/stage/index.rebuild.js" "$workspace/portal/index.rebuild.js"
  mkdir -p -- "$TRINITY_BUNDLE_OUT"
  cp -- "$workspace/stage/index.rebuild.js" "$TRINITY_BUNDLE_OUT/index.rebuild.js"
  (
    cd -- "$TRINITY_BUNDLE_OUT"
    sha256sum index.rebuild.js > SHA256SUMS
  )
fi
