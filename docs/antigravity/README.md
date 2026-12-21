# Antigravity — dokumentácia

Rozsiahla dokumentácia pre **Antigravity**, AI asistenta najnovšej generácie a coding mastera v systéme Trinity. Vytvorené 2026-12-21 na pokyn Basterixa, tímom Basterix (Muse Trinity + subagenti), s handoffom pre Codex.

> Táto dokumentácia rozlišuje **víziu**, **implementované**, **čiastočné** a **plánované**. Dokumentácia nie je dôkaz, že schopnosť beží v produkcii. Živý stav over cez `/health`, `/ready`, commit tag a reálny test funkcie.

## Obsah

1. [Vízia a identita](01-vision-and-identity.md) — čo je Trinity/Antigravity, Mastermind vízia, Anderson ako tvár, zásady pravdivosti
2. [Architektúra](02-architecture.md) — control core, Hustle, PC Bridge, prostredia auru.space/auru.dev, monorepo
3. [Coding master](03-coding-master.md) — najvyššia úroveň kódovania, Neo, vyhľadávanie a aplikovanie vylepšení, zasadnutia agentov
4. [Agenti a tím](04-agents-and-team.md) — tím Basterix, register, kontrakt úloh a návrh kolónie
5. [Prevádzka, bezpečnosť a brány](05-operations-security-gates.md) — overovanie, owner-only prístup, secrets, schvaľovacie brány, incidenty
6. [Stav a roadmapa](06-status-roadmap.md) — východiskový stav 2026-12-21, blokátory, poradie realizácie
7. [Codex handoff](07-codex-handoff.md) — úloha pre Codex: review dokumentácie, Meta fix, Agent OS, deploy-with-tag

## Základné fakty

- Kanonický repozitár: `uscolective-byte/Trinity-antigravity`, vetva `main`
- Produkcia: `auru.space`, Worker `trinity`, verzia zdroja 11.1.0
- Tréning: `auru.dev`, nikdy neprepisovaná produkčným nasadením
- Vlastník a schvaľovacia autorita: Basterix
- Trinity Anderson: fiktívna AI modelka a tvár Trinity, vždy čestne označená ako AI

## Ako dokumentáciu udržiavať

- Každá zmena systému aktualizuje príslušnú sekciu v tom istom commite.
- Stavové tvrdenia majú dátum a dôkaz; zastarané tvrdenia sa opravujú, nie kopírujú ďalej.
- Jeden píše, druhý overuje. Handoff: Projekt / Vlastník / Commit-verzia / Dôkaz / Stav / Ďalší krok.
- Žiadne secrets, heslá, tokeny ani súkromné údaje v dokumentácii ani vo verejných issues.

## Stav a dôkaz · 21. 12. 2026

Revízia vychádza z bcdc620. Zdroje, lokálne overenie a aktuálne nasadenie sú samostatné dôkazy.
