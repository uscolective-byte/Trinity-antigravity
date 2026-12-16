# Trinity Antigravity

Trinity je AI asistentka s webovým chatom, panelom Omni-Dev, nástrojmi cez MCP a prepojením na autorizovaný počítač. **Ivan Sabo (Basterix) je iniciátor, tvorca pôvodného konceptu, zakladateľ a vlastník projektu Trinity.**

<!-- trinity-release:start -->
Verzia zdroja: **11.1.0**. Repozitár: [uscolective-byte/Trinity-antigravity](https://github.com/uscolective-byte/Trinity-antigravity), vetva **`main`**.

| Doména | Prostredie | Worker |
|---|---|---|
| auru.space | production | `trinity` |

Tieto údaje sa generujú zo zdrojov a konfigurácie. Aktuálne nasadenie over cez `/health`, `/ready` a commit tag; nejde o živý stav integrácií.
<!-- trinity-release:end -->

## Kanonická konfigurácia a prostredia

- Jediný zdroj pravdy pre produkčný Worker je `Trinity/wrangler.jsonc` (vstup `Trinity/src/index.js`). Koreňový `wrangler.jsonc` je jeho generované zrkadlo (`node scripts/sync-root-wrangler.mjs`, kontrola `--check`); ručne ho neupravuj a nemaž, kým ho používajú testy a deploy workflow.
- `auru.space` je produkcia (Worker `trinity`). `auru.dev` je tréningové prostredie so samostatným Workerom `Auru-Dev-Worker/`; produkčné nasadenie ho nesmie prepísať.
- Verzia Trinity je **11.1.0** (`Trinity/package.json` a generovaný blok vyššie). Koreňové `package.json` verzia 2.5.0 je verzia monorepa, nie verzia Trinity.
- Nasadenie sa označuje celým commit SHA ako deployment tag. Aktuálny stav over cez `/health`, `/ready` a deployment tag; README ani stavové súbory nie sú dôkazom živého stavu. Zastaraný `stav-projektu.json` bol odstránený; `SYNC-BUILD.ps1` generuje stav do `logs/project-status.json`.
- Google prihlásenie: v konfigurácii je `GOOGLE_ENABLED=false`. Kým nie je overený funkčný Google OAuth klient, Google cesta sa nemá používať ako prihlasovacia cesta; funkčné prihlásenie popisuje `Trinity/README.md`.
- PC Bridge: heartbeat (zariadenie je online) nie je dôkaz vykonania úlohy. Vykonanie potvrdzuje až odpoveď/receipt konkrétnej úlohy.
- Aktívny kód je najmä `Trinity/`, `Local-Gateway/`, `Local-Desktop/`, `PC-Bridge-V3/` a samostatné Workery s vlastnými konfiguráciami. `Archive/` je historický materiál, nie aktívny build; koreňové `src/` sú kompatibilné odkazy a `Trinity/src/v4/` obsahuje používané moduly.


## Kde začať

- [Trinity](https://auru.space/) a [Omni-Dev](https://auru.dev/#omnidev) otvárajú produkčnú aplikáciu.
- [Mobilný chat](https://auru.dev/mobile) používa webové rozhranie Trinity.
- [Architektúra](ARCHITECTURE.md) opisuje návrh vrstiev. [API referencia](API_REFERENCE.md) dokumentuje rozhrania.
- [Príručka Trinity Docs](docs/trinity-handbook/README.md) obsahuje používateľskú, vývojársku a prevádzkovú príručku, mapu tokov Workerov, prehľad autorstva a licencií a kapitolu AI/Tetrakis.
- [Príručka Workera](Trinity/README.md) pokrýva prihlásenie, lokálny vývoj a nasadenie. [Prevádzkový postup](docs/runbooks/deploy-and-migrate.md) opisuje nasadenie a migrácie.

## Čo je v repozitári

| Časť | Úloha |
| --- | --- |
| [Trinity/](Trinity/) | Produkčný Cloudflare Worker (`auru.space`), webové rozhranie, chat, autorizácia, MCP, právny portál a smerovanie nástrojov. |
| [trinity-cron/](trinity-cron/) | Plánovaný Cloudflare Worker pre hodinovú kontrolu expirovaných predplatných a prenájmov domén v D1 (`0069_commerce_core.sql`). |
| [Local-Gateway/](Local-Gateway/), [Local-Desktop/](Local-Desktop/) | Lokálna schvaľovacia brána a desktopové rozhranie. |
| [app/workspace/](app/workspace/), [src/ui/](src/ui/) | Nové tmavé terminálové UI s binárnym pozadím (`0/1`), stavom služieb a správou schvaľovacích tiketov. |
| [Integrations-Worker/](Integrations-Worker/), [Knowledge-Worker/](Knowledge-Worker/), [Audit-Worker/](Audit-Worker/), [Capacity-Worker/](Capacity-Worker/) | Vyhradené služby pre integrácie, znalosti, audit a kapacitu. Ich konfiguráciu over v súboroch Wrangler. |
| [Jericho-Worker/](Jericho-Worker/), [contracts/tetrakis/](contracts/tetrakis/) | Finančné moduly a zdroj tokenového kontraktu. Pripojenie poskytovateľa a stav transakcie over samostatne. |
| [Firebase/](Firebase/) | Konfigurácia hostingu a prezentačná stránka Trinity. |

## Funkcie a stav pripojení

| Funkcia | Čo je implementované | Ako overiť prevádzku |
| --- | --- | --- |
| Omni-Dev a PC Bridge | Prehliadanie pracovného priečinka, terminál a export CSV. | V prihlásenej relácii otvor priečinok a skontroluj výsledok. Stav Online potvrdzuje prihlásenie zariadenia, úspech operácie potvrdzuje jej odpoveď. |
| Google Drive | Výber súboru a import podporovaného textu do konceptu. | Vyber súbor po prihlásení do Google a skontroluj, či jeho text pribudol v koncepte. |
| Spotify | Ovládanie hudby z rozhrania Trinity. | Spusť prehrávanie vo vlastnej relácii a over, že funguje v prehliadači. |
| Modely a externé služby | Pripojenia závisia od konfigurácie konkrétneho poskytovateľa. | Urob autorizovanú skúšobnú požiadavku cez Trinity a skontroluj výsledok. |
| Firebase Hosting | Samostatná prezentácia pripravená v repozitári. | Over vydanú verziu na adrese hostingu po nasadení. |
| Google AI Studio Bridge | Priamy most do `generativelanguage.googleapis.com/v1beta` (`/api/assistant/ai-studio/status`, `/models`, `/verify`, `/generate`, `/co-create`, `/sessions`), nástroj `google_ai_studio` a MCP nástroje `google_ai_studio_*`. | Ulož kľúč cez šifrovaný Trezor (`google_ai_studio` / `gemini`), Worker secret alebo Cloudflare Secrets Store a over cez `POST /api/assistant/ai-studio/verify`. |
| Tetrakis (`$TTK`) Native Space | Neväzobný Web3 priestor pre Base L2 ERC-20 (`1 000 000 000 TTK`, `/tetrakis-logo.png`, Truth Policy 2.1 fail-closed overenie) a 4 natívne ekosystémové roly popri `@wallet`. | Over stav kontraktu cez `GET /api/assistant/crypto/tetrakis` alebo `node scripts/verify-tetrakis.mjs`. |

## Tetrakis (`$TTK`) — 4 natívne ekosystémové roly

1. **Natívne platby v chate a okamžité P2P prevody** — priame prevody medzi peňaženkami, prepitné a platobné požiadavky v Trinity Messengeri a `@wallet`.
2. **Ekonomika Mini-Apps, AI Studia a botov** — natívne platidlo pre weby a aplikácie generované v AI Studiu, agentov, skilly, pluginy a mikroslužby.
3. **Domény, mená (`@handle`) a digitálne aktíva** — využitie pre ekosystémové používateľské mená/handly, doménové a hostingové služby a overiteľné digitálne aktíva/zberateľské položky.
4. **Ekonomika tvorcov, výpočtov a neväzobný Tetrakis Space** — vlastná peňaženka pod kontrolou používateľa (privátne kľúče nikdy neopúšťajú používateľa), odmeny tvorcov a zúčtovanie edge výpočtov/úložiska. *(Truth Policy 2.1: overený on-chain stav kontraktu sa vždy odlišuje od vízie ekosystému; Trinity nikdy nevymýšľa trhovú cenu ani neoverený deploy.)*

## Dvojjazyčná architektúra (Dual-Language Architecture)

- **Inžinierska a interná vrstva (100 % angličtina / English):** zdrojový kód, komentáre, JSDoc, identifikátory, interné logy, interné inštrukcie agentov, schémy nástrojov a technická dokumentácia.
- **Používateľská komunikácia (slovenčina / Slovak):** konverzačné odpovede Trinity, pozdravy, notifikácie a používateľské rozhranie komunikujú prirodzenou slovenčinou (pokiaľ používateľ nenapíše v inom jazyku).

## Vývoj a nasadenie

Na Windows spusti z koreňa repozitára:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/install-all.ps1
npm.cmd run check
npm.cmd test
npm.cmd run build:worker
```

Produkčné nasadenie vychádza z vetvy **main**. Po nasadení over stav a nasadený commit na oboch doménach. Pri integráciách over aj konkrétnu akciu v prihlásenej relácii. Hodnoty kľúčov a tokenov patria do úložiska tajomstiev príslušnej služby.

## Vlastníctvo, GDPR, Licencie a Právny rámec

- **Výlučný vlastník, zakladateľ a hlavný architekt (Sovereign Owner):** **Ivan Sabo** (alias **Basterix / Basterix31** · Underground Street Colective / US Colective, Slovenská republika, EÚ) · kontakt: `usc31@auru.space`.
- **List vlastníctva a duševného vlastníctva:** [docs/legal/OWNERSHIP.md](docs/legal/OWNERSHIP.md) · [Trinity/docs/OWNER_DEED.md](Trinity/docs/OWNER_DEED.md) · živá stránka [`https://auru.space/ownership`](https://auru.space/ownership)
- **Ochrana osobných údajov (GDPR — EÚ 2016/679 & zákon SR č. 18/2018 Z. z.):** [docs/legal/PRIVACY_POLICY.md](docs/legal/PRIVACY_POLICY.md) · živá stránka [`https://auru.space/privacy`](https://auru.space/privacy)
- **Obchodné podmienky & Anti-Spam (ToS / AUP):** [docs/legal/TERMS_OF_SERVICE.md](docs/legal/TERMS_OF_SERVICE.md) · živá stránka [`https://auru.space/terms`](https://auru.space/terms)
- **Licencie (MIT Open-Core & `TRINITY-COMMERCIAL-2.0`):** [LICENSE](LICENSE) · [docs/legal/LICENSING.md](docs/legal/LICENSING.md) · živá stránka [`https://auru.space/license`](https://auru.space/license)
- **EU AI Act (Nariadenie EÚ 2024/1689, čl. 50):** [docs/legal/AI_ACT_DISCLOSURE.md](docs/legal/AI_ACT_DISCLOSURE.md) · živá stránka [`https://auru.space/security-policy`](https://auru.space/security-policy)

[List vlastníctva](docs/legal/OWNERSHIP.md) · [GDPR](docs/legal/PRIVACY_POLICY.md) · [Podmienky](docs/legal/TERMS_OF_SERVICE.md) · [Licencie](docs/legal/LICENSING.md) · [EU AI Act](docs/legal/AI_ACT_DISCLOSURE.md) · [Bezpečnostné hlásenia](SECURITY.md) · [MIT Licencia](LICENSE) · [Charta](SOVEREIGN_CHARTER.md)
