# 05 — Operácie, bezpečnosť a schvaľovacie brány

Táto sekcia popisuje, ako sa Antigravity (Trinity) prevádzkuje, overuje a
chráni. Platí pre chránený vývoj na `auru.space`, doménu vytváraných webov `auru.dev`,
repozitár `uscolective-byte/Trinity-antigravity` (vetva `main` je jediný
produkčný zdroj) a Anderson vrstvu v samostatnom Cloudflare účte.

Základné pravidlo: **nič sa nehlási ako hotové bez živého dôkazu.**
Health endpoint, heartbeat, placeholder, simulácia ani vlastné hlásenie
agenta nie sú dôkaz, že funkcia funguje pre Basterixa.

## 1. Overenie naživo (end-to-end)

Každá zmena sa overuje na rovnakej ceste, akú používa Basterix:

| Oblasť | Čo je dôkaz | Čo dôkaz nie je |
|---|---|---|
| Login | Basterix sa na telefóne prihlási a dostane odpoveď v chate | `/health` a `/ready` vracajú 200 |
| Chat | Správa odíde, príde použiteľná odpoveď, text sa nestratí pri chybe | Worker beží, MCP ping je healthy |
| Konektor | Správy/obsah sa reálne načítajú z účtu | Účet je v zozname „connected“ |
| Publikácia | Publikovaný link sa otvorí a ukazuje schválený obsah | Draft existuje, API vrátilo OK |
| Deploy | Deployment tag = presný commit z `main`, verzia a čas sedia | Deployment existuje, tag je `null` |
| Metriky | Čísla prečítané zo zdroja, vrátane nuly | Odhad, rast followerov prezentovaný ako príjem |
| PC Bridge | Reálna úloha na Dell sa vykoná a vráti výsledok | Heartbeat / dostupnosť zariadenia |

Ak dôkaz chýba, stav sa hlási presne tak, ako je: navrhnuté, postavené,
nasadené alebo overené — nikdy jedno číslom za všetky štyri.

### Štyri stavy, nikdy zmiešané

1. **Designed** — návrh, kontrakt, plán. Kód nemusí existovať.
2. **Built** — kód existuje lokálne a prechádza testami.
3. **Deployed** — beží na produkčnom účte s konkrétnou verziou.
4. **Verified** — overené naživo end-to-end podľa tabuľky vyššie.

Placeholdery a drafty sa označujú ako placeholdery a drafty vo všetkých
reportoch, počtoch a handoffoch. Fleet sa nehlási ako „live“, ak časť
jednotiek čaká na reálnu logiku.

### Jeden píše, druhý overuje

Agent, ktorý jednotku postavil, nie je jediným dôkazom, že funguje.
Handoff má vždy tvar:

```text
Projekt / Vlastník / Commit-verzia / Dôkaz / Stav / Ďalší krok
```

## Jeden vlastník, viac overených prihlasovacích účtov (kandidát)

[Pravidlá Owner profilu a bezpečného prihlásenia](owner-login-aliases.md)
opisujú explicitný zoznam piatich prihlasovacích identít a nemenné
hranice medzi overením účtu, profilom a schvaľovaním jednotlivých akcií.

## 2. Schvaľovacie brány (approval gates)

Tieto akcie potrebujú **presné schválenie Basterixa** — konkrétny obsah,
príjemcu, sumu alebo verziu. Všeobecné „urob všetko“ ani vyhlásenia
o plnej moci brány nenahrádzajú:

- publikovanie (post, reel, story, listing, kniha),
- outreach — presný príjemca aj presný text,
- reklamné výdavky a akékoľvek míňanie peňazí,
- deployment do produkcie,
- mazanie konfigurácií, Workerov, dát,
- reálne platby a prijímanie platieb mimo schváleného katalógu,
- identitné a bankové kroky (overenie totožnosti, daňové údaje, výplaty),
- systémové approval karty.

Keď brána blokuje, práca sa pripraví až po ňu a Basterix dostane jeden
jasný krok na schválenie — nie polotovar a nie tiché obídenie brány.

## Postup pri výpadku konektora

Over cestu stránky, načítanie JavaScriptu a až potom API. Pri 401 obnov
reláciu vlastníka. Pri 403 porovnaj identitu, pravidlo Access a udalosť WAF.
Výnimku obmedz na konkrétnu metódu, cestu a chybné pravidlo. Zachovaj Access,
kontrolu pôvodu a väzbu na reláciu. Do logu nepatria URL s OAuth parametrami.
Pri chybe časového limitu sa vráť na čistú stránku pripojenia. Neopakuj výmenu kódu.

## Vydanie a návrat

Pred vydaním porovnaj HEAD s aktuálnym main a skontroluj celý pracovný strom.
Zaznamenaj predošlú aktívnu verziu. Pri chybe po zmene zastav ďalšie kroky,
uchovaj očistené dôkazy a vyžiadaj súhlas na konkrétny návrat. Po návrate over
aktívnu verziu a pôvodný prípad použitia. Tréningové prostredie nemeníš.

## Stav a dôkaz · 21. 12. 2026

Schvaľovanie je prevádzková požiadavka. Manuálnu bránu produkcie obsahuje `.github/workflows/self-deploy.yml`. V tejto kontrole neprebehol deploy ani rollback.

## Kontrola vydania v Trinity

1. Overovateľ skontroluje celý SHA na `main` a výsledky testov. Pri zlyhaní CI nevyvodzuj úspech z lokálnej zostavy.
2. Vlastník po schválení spustí ručný workflow pre presný SHA. Push na main spustí overenie. Nasadenie v tomto workflow vyžaduje workflow_dispatch.
3. Runner opäť zostaví Worker a porovná kontrolný súčet s artefaktom overovacej úlohy. Pri rozdiele sa upload zastaví.
4. `Trinity/scripts/deploy-with-tag.mjs` kontroluje účet, schválený commit, aktuálnu vzdialenú vetvu a čistotu vrátane nesledovaných súborov. Overenie sa opakuje pred jednotlivými nahrávaniami. Zmena vetvy počas vydania zastaví ďalšiu časť. Vydanie troch služieb nie je atómové.
5. Po nahratí porovnaj aktívny tag na každom cieli s celým SHA. Pri nezhode označ výsledok ako nepotvrdený a over, ktoré služby sa zmenili. Opakovanie ani návrat nie sú automatické.

**Stav a dôkaz · 21. 12. 2026** — lokálne testy pravidiel sú v
`Trinity/tests/deploy-with-tag.test.mjs` a `tests/production-deploy-workflow.test.mjs`.
Priame príkazy mimo repozitára tieto pravidlá nevynucujú. Úspech na GitHub runneri vyžaduje samostatné overenie.

## Automatické vydanie hlavného Workera

Cloudflare Workers Builds sleduje vetvu main nezávisle od GitHub Actions.
Push môže nasadiť trinity aj pri nedostupnom GitHub runneri.
Pred vydaním porovnaj WORKERS_CI_COMMIT_SHA s HEAD zostavy a skontroluj
mapu služieb. Po vydaní over celý SHA v značke aktívnej verzie a podiel
prevádzky. Ostatné Workery majú vlastný postup vydania.
