# Trinity Master Secrets Consolidation Map (Metadata Only)

> **Bezpečnostné pravidlo (Truth Policy 2.1):** Tento dokument obsahuje **výlučne metadáta** (názvy kľúčov, umiestnenie, scope a stav). Nikdy neobsahuje žiadne hodnoty kľúčov, tokeny ani heslá.

**Dátum auditu:** 2026-12-05  
**Cloudflare účet:** `Basterix31` (`b60342e5e52f5646fbd4e913bb409334`)  
**Cloudflare Account Secrets Store:** `default_secrets_store` (`5ba06ba934c343fa8c0dc5454ce67038`)

---

## 1. Jednotný zdroj pravdy — Konsolidovaná matica podľa poskytovateľa

| Poskytovateľ | Cloudflare Secrets Store (`5ba06ba9...`) | Worker `trinity` | Worker `trinity-omni-bridge` (v2.0.0) | GitHub Actions Secrets | D1 `ops_secret_vault` | Stav / Akcia na poriadok |
| --- | --- | --- | --- | --- | --- | --- |
| **Cloudflare** | `Cloudfalre` (2026-12-04, `workers`) | `CF_API_TOKEN`, `CLOUDFLARE_API_TOKEN`, `cf_key` | `CLOUDFLARE_API_TOKEN` + binding `CLOUDFLARE_SECRET`→`Cloudfalre` | `CLOUDFLARE_API_TOKEN` (`Trinity-antigravity`), `CLAUDFLARE_API_TOKEN` *(preklep!)*, `CF_API_TOKEN` (`trinity-morhfeus`) | 3× `verified` (`Basterkat`, `CLAUDFLARE_API_TOKENo`, `Cloudflare Sovereign API Token`) + 4× `stored` | Odstrániť preklep `CLAUDFLARE_API_TOKEN` v GitHub; zjednotiť na `CLOUDFLARE_API_TOKEN` |
| **GitHub** | `Githubefine` (2026-12-04), `GITHUBE`, `GITHUBE_FINE_TOKEN`, `Githube_fine`, `Trinitygithube_key` *(5× duplikát!)* | `GITHUB_TOKEN`, `TRINITY_GITHUB_TOKEN` | binding `GITHUB_SECRET`→`Githubefine` | `TRINITY_GITHUB_TOKEN` (`trinity-morhfeus`) | `Trinity` (**verified**) | Ponechať kanonický `Githubefine`, staršie 4 duplikáty v Secrets Store po overení zmazať |
| **OpenAI / GPT** | `APIopen` (`workers`) | `OPENAI_API_KEY` | binding `OPENAI_SECRET`→`APIopen` | — | 2× `revoked` (`Terenac`, `openai_api_key`) | Prepojené cez Secrets Store do Omni-Bridge; vyčistiť staré revokované záznamy |
| **Google / Gemini / AI Studio** | `apigoogle`, `APIodgoogle` *(2× duplikát)* | `GEMINI_API_KEY`, `GOOGLE_CLIENT_SECRET`, `TRINITY_DRIVE_PICKER_KEY` | binding `GOOGLE_SECRET`→`apigoogle` | — | `Gemini` (**failed**), 4× `revoked`, 1× custom `GEMINI_API_KEY` | Overiť a obnoviť platný Gemini/AI Studio kľúč; starý duplikát `APIodgoogle`/`apigoogle` zlúčiť |
| **Copilot** | `copilot` (`workers`) | `copilot` | binding `COPILOT_SECRET`→`copilot` | — | — | Prepojené cez Secrets Store do Omni-Bridge |
| **Ollama** | `ollama`, `ollama-Duplicate` *(duplikát)* | `OLLAMA_API_KEY` + binding `OLLAMA_SECRET`→`ollama` | binding `OLLAMA_SECRET`→`ollama` | — | 2× `stored` custom (`OLLAMA`, `OLLAMA_API_KEY`) | Zmazať `ollama-Duplicate` v Secrets Store |
| **Trinity Core / MCP** | `trinity_api`, `triniti` *(2× duplikát)* | `MCP_TOKEN`, `TRINITY_OPS_KEY`, `TRINITY_VAULT_KEY`, `TRINITY_SESSION_SECRET`, `TRINITY_ROOT_HASH`, `SOVEREIGN_LEDGER_SECRET_KEY`, `TRINITY_GUARDIAN_PROBE_KEY` | `TRINITY_API_KEY` + binding `TRINITY_SECRET`→`trinity_api` | — | `X-Trinity-API-Key` (`stored`) | Zlúčiť `triniti` a `trinity_api` |
| **PC Bridge / Local** | — | `Bridge_key`, `BRIDGE_SHARED_SECRET`, `PC_BRIDGE_KEY`, `TRINITY_BRIDGE_TOKEN`, `TRINITY_GATEWAY_KEY` | cez `trinity-mcp` (`pc-local`) | — | — | `trinity-pc-bridge` má `ADMIN_TOKEN`, `AGENT_TOKEN`, `BRIDGE_KEY`; `trinity-staging` má `TRINITY_GATEWAY_KEY` |
| **Telegram** | — | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_ALLOWED_USER_IDS` | `TELEGRAM_BOT_TOKEN` | — | `Telegram Bot Connector` (**verified**) | Aktívne aj na `trinity-bridge` (`TELEGRAM_BOT_TOKEN`, `TRINITY_API_KEY`) |
| **Firecrawl** | — | `firecrawl` | chýba `FIRECRAWL_API_KEY` (treba pridať do Secrets Store) | — | — | Presunúť/doplniť do Account Secrets Store ako `firecrawl` a naviazať na `trinity-integrations` + `trinity-omni-bridge` |
| **Anthropic (Claude)** | **CHÝBA** | **CHÝBA** | **CHÝBA** | — | **CHÝBA** | Vložiť `ANTHROPIC_API_KEY` do Secrets Store + Trinity Vault |
| **Vercel** | **CHÝBA** | **CHÝBA** | **CHÝBA** | **CHÝBA** (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) | **CHÝBA** | Vložiť `VERCEL_TOKEN` do Secrets Store + Trinity Vault + GitHub Secrets |
| **Railway** | **CHÝBA** | **CHÝBA** | **CHÝBA** | — | **CHÝBA** | Vložiť `RAILWAY_API_TOKEN` do Secrets Store + Trinity Vault |
| **Kraken** | **CHÝBA** | **CHÝBA** | **CHÝBA** | — | **CHÝBA** | Vložiť `KRAKEN_API_KEY` + `KRAKEN_API_SECRET` (alebo JSON do Trinity Vault `kraken`) |
| **Ostatné (R2, Meta, Notion, MT5, NPM, Docker, Grok)** | `R2`, `default_grok_default` *(len `ai_gateway`)*, `Secret`, `snowy-wave-03db`, `API-HUB`, `ssh`, `meta5`, `mat` | `META_APP_SECRET`, `R2_*`, `NPM`, `notionaccess`, `docker_login_u_basterix31` | `META_APP_ID` var | — | `discord` (**verified**), `webhook` (**verified**), `Walletbot OAuth` (**verified**), `notion` (`stored`) | Preveriť neklasifikované názvy (`Secret`, `snowy-wave-03db`, `API-HUB`, `mat`) |

---

## 2. Ostatné Cloudflare Workery s vlastnými tajomstvami (7 zo 61)

- `trinity`: 36 Worker secrets
- `trinity-omni-bridge`: 3 Worker secrets + **7 Account Secrets Store bindings** (v2.0.0)
- `trinity-guardian`: `ACCOUNT_ID`, `TRINITY_INTERNAL_KEY`, `TRINITY_OPS_KEY`
- `trinity-pc-bridge`: `ADMIN_TOKEN`, `AGENT_TOKEN`, `BRIDGE_KEY`
- `trinity-bridge`: `TELEGRAM_BOT_TOKEN`, `TRINITY_API_KEY`
- `trinity-profile`: `Profilapi_key`
- `trinity-staging`: `TRINITY_GATEWAY_KEY`
- Zvyšných 54 workerov: 0 vlastných Worker secrets.

---

## 3. Identifikovaný blokátor v GitHub Actions

Všetky GitHub Actions behy v `uscolective-byte/Trinity-antigravity` momentálne zlyhávajú po 1–3 sekundách s hlásením:
> `The job was not started because your account is locked due to a billing issue.`

Kým sa neobnoví fakturácia/kvóta GitHub Actions, nasadenia do Cloudflare sa musia vykonávať priamo cez autorizovaný Cloudflare MCP / Wrangler.
