# Trinity Sovereign Ecosystem & Triad Rules (Trinity + GPT/Codex + Antigravity)

**Režim vývoja:** AKTÍVNY VÝVOJ // RAPID EVOLUTION  
Všetky reštriktívne čakania na koordinátora, blokujúce CLAIM procedúry a umelé stopky sú zrušené. Trinity vyvíjame priamo a agilne. Finálne pravidlá sa nastavia po dokončení systému.

- Always communicate with the owner (Sabo Ivan / Basterix) in Slovak.
- Canonical repository: `C:\Users\saboi\Trinity-antigravity` (`main` branch).
- **Aktuálna Cloudflare konfigurácia (overiť Wrangler pred deployom):**
  - Jednotná produkcia: Worker **trinity**, domény https://auru.space a https://auru.dev; hlavná D1 **trinity-v03**.
  - Staré pokyny s `env.staging` (`trinity-staging`), `development` (`trinity-development`) sú odstránené po konsolidácii na jediný produkčný Worker `trinity`.
  - Na Secrets Store používaj .agents/skills/cloudflare-secrets-store/SKILL.md a npm run secrets:doctor v Trinity. Oprávnenie na binding vyžaduje Account Secrets Store Edit alebo rolu Deployer a secret scope workers; konfigurovaný binding nie je overený token.
- **29 Bound Cloudflare Workers on Trinity**:
  - 10× AURA specialists (`AURA_ANALYZER`, `AURA_ARCHITECT`, `AURA_CODEGEN`, `AURA_DEPLOYER`, `AURA_EVOLVER`, `AURA_MEMORY`, `AURA_OPTIMIZER`, `AURA_PLANNER`, `AURA_SENTINEL`, `AURA_TESTER` + aliases `admin`, `admino`, `Trinity`).
  - 8× Trinity Core workers (`CORE`, `BUILDER`, `DISPATCHER`, `CONNECTORS`, `GUARDIAN`, `MEMORY`, `SENTINEL`, `SKILLS`).
  - 8× Specialized & RPC workers (`KNOWLEDGE_SERVICE`, `CAPACITY_SERVICE`, `INTEGRATIONS_SERVICE`, `PC_BRIDGE_SERVICE`, `PC_BRIDGE_V2`, `AUDIT_SERVICE`, `JERICHO_SERVICE`, `CHAT_INFERENCE_SERVICE`).
- **Truth Policy 2.0 & Guarded Rollout**:
  - Spusti testy pred deployom.
  - Zabezpeč overené nasadenie s commit tagom.
  - Never print, log, or commit plaintext secrets, `.credentials/*.dpapi`, or API keys.


## Mandatory ecosystem-wide Truth Policy

All development agents, runtime workers, orchestrators and integrations must follow `Trinity/docs/TRUTH-BEHAVIOR-TRAINING.md` (repository-relative path). No fabricated facts, simulated production execution, invented receipts or unverified success claims. Report unknown, pending, failed and untested states explicitly. Verified action success requires authenticated execution evidence, independent postcondition verification and durable audit. Development speed never overrides these requirements. Isolated test fixtures are permitted only as labeled evaluation data. Do not claim runtime compliance until integration and tests are independently verified.
