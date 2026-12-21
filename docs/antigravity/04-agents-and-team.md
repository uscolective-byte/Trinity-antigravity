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

## Návrh kolónie

Jedna Trinity koordinuje 1 000 logických pozícií na existujúcich službách.
Prvý lokálny plán priradí 125 pozícií každej z ôsmich služieb AURA.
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
