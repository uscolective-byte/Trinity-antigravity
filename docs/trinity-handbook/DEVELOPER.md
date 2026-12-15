# Vývojárska príručka
*Zakladateľ a vlastník projektu: Ivan Sabo (Basterix).*

## Mapa systému
- `Trinity/`: hlavný Worker, webový chat, identity, autorizácia a smerovanie nástrojov. Kanonická konfigurácia `Trinity/wrangler.jsonc`; vstup `Trinity/src/index.js`.
- `PC-Bridge-Worker/`, `Local-Gateway/`, `Local-Desktop/`: cloudová a lokálna vrstva; práva viaž na identitu a schválenú operáciu.
- `Integrations-Worker/`, `Knowledge-Worker/`, `Audit-Worker/`, `Capacity-Worker/`: špecializované Workery; binding v kode nie je dôkaz nasadenia.
- `Jericho-Worker/`, `contracts/tetrakis/`, `packages/crypto-core/`: oddelené finančné/kontraktové moduly; nič z lokálneho zdroja samo nepotvrdzuje nasadenie alebo platbu.
- Tok: klient → Access a aplikačná autentifikácia → Worker → vybraná AI/služba/nástroj → odpoveď a dôkaz. D1 pre trvalé záznamy; KV/R2 a ďalšie úložiská podľa bindingu. Over skutočnú cestu požiadavky.

## Začíname bez produkčných zápisov
1. Použi vlastný checkout kanonického repozitára na `main`; zaznamenaj commit. Preskúmaj `package.json`, lockfile a príslušný Wrangler config.
2. Nainštaluj závislosti cez `npm ci` pre príslušné balíky po kontrole skriptov. Použi lokálne testovacie dáta a samostatné prostredie bez produkčných kľúčov.
3. `npm run docs:check` kontroluje generované poznámky. `npm --prefix Trinity test` zahŕňa build a lokálne testy. Nepoužívaj `deploy:prod` ani `migrate:prod` len preto, aby si overil dokumentáciu.
4. Odlišuj build, test, commit, push, nasadenie a prihlásený koncový test. Aktualizuj tabuľku funkcií iba po reprodukovateľnom dôkaze.

## Prvý API test
- Pre kontrakt pozri [API_REFERENCE.md vo východiskovom commite](https://github.com/uscolective-byte/Trinity-antigravity/blob/886b1e415a43a80078c85f3b57d328e2fc1c0e52/API_REFERENCE.md). Na povolenom teste skúšaj `/health`, `/ready` a autentifikovaný `POST /api/chat` s testovacou správou. Over požadovaný formát, pravidlá relácie a SSE/JSON podľa reálnej odpovede.
- Zapíš doménu, commit/verziu, čas, HTTP stav a dôkaz správnej služby. Tokeny, text zákazníka a úplné hlavičky nezverejňuj.
- 401/403 rieš kontrolou identity či rozsahu, nie obchádzaním; 429 obmedz frekvenciu; 5xx koreluj s redigovaným identifikátorom požiadavky a verziou. Opakovanie operácie so zápisom vyžaduje overenie idempotencie.
- Nový konektor dokumentuje účel, vlastníka, endpoint, oprávnenia, uloženie tajomstiev, odpojenie, údaje, chyby, retry/idempotenciu a test s fiktívnymi dátami.

