# 07 — Odovzdanie pre Codex

Zdrojom je `docs/antigravity/`. Jeden člen tímu mení kód a druhý kontroluje
správanie aj dôkazy. Prístup ku komunikácii sa overuje podľa aktuálneho pripojenia.
Verejný záznam v #74 obsahuje len technický rozsah a očistené výsledky.


## Revízia dokumentácie

Codex má:

1. Prečítať dokumentáciu Antigravity v `docs/antigravity/` (sekcie 01–07)
   a porovnať ju s reálnym kódom v repozitári.
2. Opraviť každé tvrdenie, ktoré kód alebo živý stav nepotvrdzuje.
   Navrhnuté / postavené / nasadené / overené držať oddelene;
   placeholdery označovať ako placeholdery.
3. Rozšíriť chýbajúce časti ako coding master najnovšej generácie:
   architektúra agentov, kontrakty správ, pamäť, nástroje a konektory,
   rozhodovacia logika, sub-agenti, workflow 24/7, testovacia stratégia
   a prevádzkové runbooky.
4. Nevymýšľať úspechy. Ak funkcia neexistuje, patrí do roadmapy ako
   plánovaná, nie do zoznamu schopností.
5. Každú sekciu ukončiť stavom a dôkazom: čo je overené, čím a kedy.


## Kontrolný zoznam

1. Meta musí skončiť zrozumiteľným stavom aj pri 401, 403, neplatnom tele alebo výpadku. WAF sa mení samostatne po schválení.
2. Agent OS používa existujúci register a overenú identitu vlastníka. Otestuj aj zamietnutie, audit a chýbajúce väzby.
3. Lokálne over, že nečistý strom alebo nesprávny tag zastavia vydanie pred sieťovým zápisom.
4. Zaznamenaj projekt, vlastníka, commit, Worker verziu, dôkaz, stav a ďalší krok. Odovzdanie zdrojov neznamená nasadenie.

## Stav a dôkaz · 21. 12. 2026

Podklad Muse bol prijatý ako osem súborov s 973 riadkami. Verejná revízia oddeľuje návrh od produkcie a vynecháva súkromné prevádzkové údaje.
