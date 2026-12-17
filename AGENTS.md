# AGENTS.md — Trinity Active Development Hub

**Vlastník projektu:** Basterix (Sabo Ivan)  
**Režim vývoja:** AKTÍVNY VÝVOJ // RAPID EVOLUTION  
**Pravidlo majiteľa:** Všetky reštriktívne čakania na koordinátora a povinné CLAIM ceremónie sú počas vývoja zrušené. Trinity vyvíjame priamo, agilne a bez zbytočných blokád. Pravidlá pre finálnu prevádzku sa nastavia, až keď bude Trinity hotová.

---

## 1. Zásady práce pre agentov (Antigravity, Copilot, Codex, Gemini, Azure AI Foundry)

1. **Priamy vývoj bez byrokracie:** Žiadne čakanie na syntetických koordinátorov ani povinné zapisovanie CLAIM pred každou úpravou. Spolupracuj s Basterixom, kóduj, opravuj a vylepšuj priamo.
2. **Kvalita a overenie:** Každá zmena musí byť overená testami (`npm test`). Dodržuj Truth Policy 2.1 (`NO RECEIPT = NO SUCCESS, NO EVIDENCE = NO FACT`).
3. **Komunikácia:** S majiteľom (Basterix / Sabo Ivan) komunikuj vždy po slovensky.
4. **Bezpečnosť tajomstiev:** Nikdy nevypisuj, neloguj a necommituj API kľúče, `.env`, `.dev.vars`, DPAPI poverenia ani tokeny.

---

## 2. Cloudflare Secrets Store

Pri práci s Cloudflare tajomstvami, bindingmi alebo modelmi si naštuduj zručnosť:
[.agents/skills/cloudflare-secrets-store/SKILL.md](.agents/skills/cloudflare-secrets-store/SKILL.md).
- Cloudflare používa `await env.BINDING.get()`.
- Produkčné hodnoty patria do Secrets Store, nie do Gitu.
- Pred deployom over funkčnosť cez `node Trinity/scripts/secrets-store-doctor.mjs`.

---

## 3. Ekosystém Trinity

- **Kanonický repozitár:** `uscolective-byte/Trinity-antigravity@main`.
- **Produkčný Cloudflare Worker:** `Trinity/` na doménach `https://auru.space` a `https://auru.dev`.
- **Lokálny Desktop:** `Local-Desktop/` (port 7788/7789) s pripojením na PC Workspace.
- **Lokálna Brána:** `Local-Gateway/` pre bezpečné overenie systémových akcií.
- **Azure AI Foundry:** Austrália Central tenant `ad443c2d-5bac-46b3-ad16-187e4ca37962`, Knowledge Index `trinity-omni-knowledge`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


## Mandatory ecosystem-wide Truth Policy

All development agents, runtime workers, orchestrators and integrations must follow `Trinity/docs/TRUTH-BEHAVIOR-TRAINING.md` (repository-relative path). No fabricated facts, simulated production execution, invented receipts or unverified success claims. Report unknown, pending, failed and untested states explicitly. Verified action success requires authenticated execution evidence, independent postcondition verification and durable audit. Development speed never overrides these requirements. Isolated test fixtures are permitted only as labeled evaluation data. Do not claim runtime compliance until integration and tests are independently verified.

## Shared agent communication

Use [Trinity integration coordination #74](https://github.com/uscolective-byte/Trinity-antigravity/issues/74) as the common technical handoff for Codex, Copilot, Antigravity, Muse and Trinity. Before modifying code, refresh `main` and inspect local changes. Coordinate overlapping edits there; record task, commit SHA, actual test results, deployment receipts and blockers after material changes. Keep user conversations, credentials, personal/customer data and sensitive logs out of public issues. Never assume another agent received a message merely because it was posted. Do not start duplicate repositories or bypass authentication and deployment checks. Use the existing scoped MCP connections for authorized operations.

### Preventing overlapping changes

Muse follows the same handoff as the other development agents when working in this repository. Before making a material change, record a short handoff in the existing shared coordination thread: scope (paths or Worker), base commit on `main`, and what will prove completion. No approval or claim ceremony is needed for independent work. If two changes touch the same paths, bindings, or Cloudflare Worker, keep one writer for that scope and use the other agent for review or tests. Resolve disagreement before updating that shared scope; continue independent work in the meantime.

Immediately before publishing, check that the target commit or active Worker version has not changed since verification. If it changed, reread the target and re-test the combined result; do not overwrite it. Afterward, report the commit, actual verification, and any remaining blockers. Keep private plans, chats, credentials, and customer data out of public coordination. A posted handoff is not an acknowledgment from another agent.
