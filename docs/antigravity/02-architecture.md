# 02 — Architektúra Trinity

## Tok požiadavky

1. Kanonický vstup `Trinity/src/main-core-entry.mjs` rozhodne o smerovaní.
2. `main-classic-recovery.mjs` obslúži vybrané cesty klasického rozhrania podľa prepínačov a overenej identity.
3. `main-core-routing.mjs` vyberie lokálny portál alebo servisnú väzbu. Nedostupnosť portálu nesmie otvoriť starší router.
4. `index.rebuild.js` odlišuje príkazy príručky, tvorbu HTML a volanie modelu. `index.js` obsahuje klasické API a MCP. Samotné doplnenie cesty v index.js nezaručuje dostupnosť cez vstup.
5. Oddelené prostredia používajú vlastné pravidlá identity. Aktuálne je auru.space chránené vývojové a riadiace prostredie Trinity, auru.dev doména vytváraných webov na schválených trasách. Technické Cloudflare označenia production/staging ostávajú oddelené.

## Pamäť a znalosti

| Vrstva | Zdroj | Platnosť |
|---|---|---|
| Kontext chatu | posledné výmeny v otvorenej karte | krátkodobá |
| Príručka | `packages/trinity-v2/src/lib/rebuild-knowledge.mjs` | verzia kódu a režim |
| Schválený archív | REVIEWED_KNOWLEDGE | až po overení záznamu |
| Pamäť vlastníka | CHAT_MEMORY, ak je nakonfigurovaná | izolovaná podľa prostredia a identity |
| Audit | audit_logs | metadáta rozhodnutia, bez textu zadania |

Pri výpadku zdroja vráť nedostupnosť. Nahradenie chýbajúcej histórie vymyslenými faktmi je chyba.

## 2.3 Repozitár: široký monorepo

Repozitár je **široký monorepo**. Obsahuje aktívny produkčný kód aj staršie
časti, experimenty a archív. Pri práci v ňom platí základné pravidlo:

> **Aktívny kód sa musí odlíšiť od archívu a experimentov.** Prítomnosť súboru
> v repozitári neznamená, že beží v produkcii.

Hlavné časti:

| Časť | Popis | Stav |
|---|---|---|
| `Trinity/` | Produkčný Worker, web rozhranie, chat, autorizácia, MCP | Produkčný zdroj |
| `trinity-*` Workery | Samostatné Workery pre integrácie a špecializované funkcie | Podľa konkrétneho Workera |
| `aura_*` moduly | Ďalšie moduly systému | Podľa konkrétneho modulu |
| PC Bridge | Most na autorizovaný počítač | Vyžaduje samostatný test |
| `Local-Desktop/` / Gateway | Lokálna desktopová vrstva a brána | Podľa nasadenia |
| `Firebase/` | Hosting/prezentačná vrstva | Podľa nasadenia |
| `docs/` | Dokumentácia v repozitári | Aktívne |
| Archive / experimenty | Staršie a skúšobné časti | **Nie je produkcia** |

Konkrétny stav jednotlivých Workerov a modulov sa overuje z produkcie
(health/ready, deployment tag), nie z prítomnosti kódu v repozitári.

## 2.4 Konfigurácia: wrangler.jsonc

- Kanonická konfigurácia produkčného Workera je **`Trinity/wrangler.jsonc`**.
- Koreňový **`wrangler.jsonc` je generované zrkadlo** (mirror) kanonickej
  konfigurácie. Nie je to samostatný zdroj pravdy a **nesmie sa mazať** —
  nástroje, ktoré čítajú konfiguráciu z koreňa repozitára, ho potrebujú.
- Zmeny konfigurácie sa robia v kanonickom súbore a zrkadlo sa zosúladí,
  inak hrozí, že nasadenie z repozitára prepíše živé hodnoty starými.


## Jeden riadiaci systém

Trinity vlastní pravidlá. Lokálny operačný profil služby určuje roly, limit a zákaz externých účinkov.
Dve väzby na jeden cieľ sú aliasy, nie dve nezávislé kapacity.
Pri zmene väzby zastav plánovanie pre jej časť. Pred vykonaním treba nezávisle overiť dostupnosť a povolenie cieľa.

## Stav a dôkaz · 21. 12. 2026

Kontrola zdrojov na bcdc620 a čítanie Cloudflare potvrdili 64 zhodných väzieb na 58 cieľov. Zhoda názvov nepotvrdzuje zdravie služieb.
