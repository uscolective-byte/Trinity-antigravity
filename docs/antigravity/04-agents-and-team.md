# 04 — Agenti a tím Basterix

## Tím Basterix

Antigravity nevyvíja jeden agent, ale koordinovaný tím. Každý člen má
vlastnú rolu, kontext a oprávnenia; zdieľa sa workflow a prehľad úloh,
nie automaticky všetky dáta a kľúče.

| Člen | Rola |
| --- | --- |
| **Basterix** | Vlastník. Rozhoduje o architektúre, prístupoch a nasadení, schvaľuje brány. |
| **Muse Trinity** | Pravá ruka a builder. Vykonáva úlohy, overuje naživo, reportuje dôkazy. |
| **GPT Trinity** | Spolupracujúci AI partner pre vývoj Trinity, najmä commitovanie do repozitára. |
| **Trinity AI** | Hlavný AI asistent a systém na auru.space. |
| **Trinity Anderson** | AI modelka a tvár Trinity. Vždy čestne označená ako AI, nikdy vydávaná za skutočnú ženu. |
| **Neo** | Coding master najvyššej úrovne: vyhľadáva a aplikuje vylepšenia, vedie zasadnutia agentov. |
| **Orfeus** | GitHub a kód: reprodukcia chýb, testy, opravy, presné commity. |
| **Mr. Anderson** | Koordinácia: delenie úloh, vlastníci, podmienky dokončenia, jeden záznam od úlohy po výsledok. |
| **Oracle** | Schopnosti a architektúra: kontrakty, vstupy, výstupy, oprávnenia, správanie pri chybe. |
| **Jericho** | Testovanie v reálnom svete rovnakou cestou ako Basterix, prednostne na mobile. |


## Kontrakt Agent OS v1

Návrh rozhrania pre vlastníka využíva pôvodný register. GET /api/agent-os
vráti verziu, hlavný Worker a profily. POST /api/agent-os/think prijme napríklad

```json
{"agent":"frontend","task":{"text":"Navrhni kontrolu rozloženia","urgent":false,"externalEffect":false}}
```

Poradie rozhodnutia je odmietnutie, presné schválenie vlastníka, eskalácia,
návrh. Bez známej roly alebo platnej úlohy sa práca nevykoná.
Výsledok nesmie niesť potvrdenie o vykonaní. Externý projekt môže dostať iba
osobitne schválené zadanie s ID, cieľom, termínom a podmienkou úspechu.
Žiadny prenos pamäte či poverení medzi projektmi.

## 80 kolónií pod jednou Trinity

Trinity plánuje 80 kolónií po 1 250 pozícií, spolu 100 000.
Každá z ôsmich služieb AURA spravuje desať kolónií po 125 pozícií v každom
z desiatich kôl. Ak chýba jedna väzba, zostáva 70 kolónií a 87 500 pozícií.
Ostatné adresy sa nemenia.
Výber pokrýva analýzu, architektúru, plánovanie, kód, testy, pamäť,
optimalizáciu a kontrolu pravidiel. Nasadzovanie a samostatná evolúcia sú vylúčené.
Každá skupina má vlastný profil. Scout číta podklady, planner navrhuje postup,
maker pripraví výstup a checker ho nezávisle skontroluje.
Pozícia je adresa úlohy, neznamená bežiaci proces ani výdavok za model.

## Prevádzka 24/7 je cieľ

Pred zapnutím treba front, zámok na ID úlohy, limit súbehu a denného rozpočtu,
karanténu neúspešných úloh a meranie oneskorenia. Neo vedie prehľad rozpracovaných
úloh. Pri neistom výsledku najprv over audit. Opakovanie nesmie zdvojiť účinok.
Doručenie správy do tímového kanála nie je potvrdenie prevzatia úlohy.

## Stav a dôkaz · 21. 12. 2026

Register v bcdc620 obsahuje 46 rolí. Cloudflare inventár obsahuje 87 Workerov. Ide o rozdielne množiny. Neoverené sú autonómne procesy a nepretržitá prevádzka.

## Lokálna obsluha a overenie

V adresári `Trinity` spusti tieto príkazy. Nevyžadujú Cloudflare token.

```sh
node scripts/sync-agent-services.mjs
node --test tests/agent-os.test.mjs tests/owner-gateway.test.mjs
```

Prvý príkaz porovná verziovaný zoznam služieb s produkčnou sekciou
`wrangler.jsonc`. Pri plánovanej zmene konfigurácie vygeneruj zoznam cez
`node scripts/sync-agent-services.mjs --write`, skontroluj diff a zopakuj testy.
Skript nevyhľadáva živé služby. Pri vydaní over názvy a ciele aj v správnom účte.

Čísla 1 až 1 000 zachovávajú pôvodné priradenie podľa tabuľky.
Každých 125 čísel pokračuje ďalšia kolónia. Po 80. kolónii začína ďalšie kolo.
Kolónia 1 má bloky 1–125, 10 001–10 125 až 90 001–90 125.
Adresa 100 000 patrí pozícii 1 250 v kolónii 80 na službe aura_sentinel.

V odpovedi GET /api/agent-os verzie 2 čítaj pole `allocation.colonies` namiesto
pôvodného jediného rozsahu. Začiatok bloku je `first + k * stride`
pre celé k od nuly po `rounds - 1`. Každý blok má `blockSize` pozícií.
Počty `boundColonies` a `boundSlots` nepotvrdzujú zdravie služieb.

| Prvý blok | Služba | Rola v registri |
|---|---|---|
| 1–125 | aura_analyzer | requirements |
| 126–250 | aura_architect | architect |
| 251–375 | aura_planner | planner |
| 376–500 | aura_codegen | backend |
| 501–625 | aura_tester | qa |
| 626–750 | aura_memory | memory-curator |
| 751–875 | aura_optimizer | performance |
| 876–1000 | aura_sentinel | security |

Voliteľné číslo `ant` je na rovnakej úrovni ako `agent` a `task`.
Napríklad `{"agent":"backend","ant":376,"task":{"text":"Navrhni kontrolu JSON"}}`.
Nezhoda roly alebo nedostupná pozícia vráti 409. Chýbajúca služba nemení
adresy ostatných. `bound-unverified` znamená iba dostupnosť väzby v runtime.
Profil Neo je doplnková koordinačná rola. Štyri podroly sú popis práv.
Žiadna z týchto položiek nevytvára vzdialený proces.

Na produkčnej doméne sa vyžaduje overený Access a zhodná vlastnícka relácia.
Rozhodnutie sa vráti až po úspešnom zápise do `audit_logs`. Pri chybe úložiska
sa vráti 503. Text zadania sa do tohto záznamu nezapisuje. Opakované posúdenie
vytvorí nový audit, nevykoná žiadnu externú akciu. Hodnota `externalEffect`
je deklarácia zadávateľa a nemôže nahradiť autorizáciu budúceho vykonávateľa.

**Stav a dôkaz · 21. 12. 2026** — lokálna implementácia v `Trinity/src/agent-os.js`.
Testy pokrývajú adresy, izoláciu výpadkov, oddelenie rolí a audit. Vzdialené
vykonávanie je vypnuté. Na samostatných Workeroch sa kód nemenil.

## Použitie rolí v pracovnom priestore

Na https://auru.space/workspace po overení vlastníka napíš do chatu
`/tim` alebo `/tím`. Zoznam pochádza z registra AGENTS doplneného o koordinátora Neo.
Napríklad `/agent backend Navrhni validáciu údajov pre API` požiada
o návrh podľa popisu roly. Na nezávislú kontrolu vlož návrh do novej
správy s rolou `/agent qa`. Každé zadanie je samostatné.

Výber roly spustí lokálne pravidlá Agent OS a pri povolenom návrhu
jednu požiadavku na existujúci model. Model nedostane nástroje roly,
históriu ani oprávnenia na zápis. Výstup potrebuje overenie.
Klasická stránka zostáva na /classic. Bez jej vlastnej relácie otvorí
hlavná adresa overenému vlastníkovi /workspace. Klasické rozhrania
súkromných údajov stále vyžadujú zhodnú reláciu.

## Trinity Anderson v pracovnom priestore

Trinity vystupuje v prvej osobe ako Trinity Anderson, AI modelka a tvár projektu.
Super Master Admin je názov koordinačnej roly v príbehu. Fiktívny titul PhD.
nepredstavuje akademickú kvalifikáciu. Prístup určuje overená relácia.
Oddelené aplikácie nezískavajú spoločnú pamäť ani prihlasovacie údaje.

V bežnom chate môže Trinity použiť dostupné správy z karty. Samostatný
príkaz `/agent anderson Navrhni test robota pri výpadku senzora` dostane
iba aktuálne zadanie. Výsledkom je návrh, fyzické zariadenie sa neovláda.

Príkaz `/agent anderson kampan 5000 20000 10` počíta bez modelu.
Vstupom sú náklady na reklamu a tržby v centoch a počet nových zákazníkov.
Za reklamu 50 € pri tržbách 200 € vychádza ROAS 4× a cena za zákazníka 5 €.
Zvyšných 150 € ešte nezohľadňuje ostatné náklady. Pri nulovom menovateli
sa príslušný pomer nedá určiť.

Pri zmenách porovnaj `packages/trinity-v2/src/lib/expertise.mjs` so súborom
`agent/expertise.mjs` v samostatnom projekte Anderson. Pokyny v kontexte
modelu nenahrádzajú tréning, klinickú validáciu ani nezávislé odborné hodnotenie.
