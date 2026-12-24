# Antigravity — dokumentácia

Rozsiahla dokumentácia pre **Antigravity**, AI asistenta najnovšej generácie a coding mastera v systéme Trinity. Vytvorené 2026-12-21 na pokyn Basterixa, tímom Basterix (Muse Trinity + subagenti), s handoffom pre Codex.

> Táto dokumentácia rozlišuje **víziu**, **implementované**, **čiastočné** a **plánované**. Dokumentácia nie je dôkaz, že schopnosť beží v produkcii. Živý stav over cez `/health`, `/ready`, commit tag a reálny test funkcie.

## Obsah

1. [Vízia a identita](01-vision-and-identity.md) — čo je Trinity/Antigravity, Mastermind vízia, Anderson ako tvár, zásady pravdivosti
2. [Architektúra](02-architecture.md) — control core, Hustle, PC Bridge, prostredia auru.space/auru.dev, monorepo
3. [Coding master](03-coding-master.md) — najvyššia úroveň kódovania, Neo, vyhľadávanie a aplikovanie vylepšení, zasadnutia agentov
4. [Agenti a tím](04-agents-and-team.md) — tím Basterix, register, kontrakt úloh a návrh kolónie; [Matrix Crew – poradné kontrakty a plán pripojení](matrix-specialists.md)
5. [Prevádzka, bezpečnosť a brány](05-operations-security-gates.md) — overovanie, owner-only prístup, secrets, schvaľovacie brány, incidenty
6. [Stav a roadmapa](06-status-roadmap.md) — východiskový stav 2026-12-21, blokátory, poradie realizácie
7. [Codex handoff](07-codex-handoff.md) — úloha pre Codex: review dokumentácie, Meta fix, Agent OS, deploy-with-tag

## Základné fakty

- Kanonický repozitár: `uscolective-byte/Trinity-antigravity`, vetva `main`
- Vývoj/riadenie: `auru.space`, Worker `trinity`, verzia zdroja 11.1.0; technické označenie production neznamená dokončený produkt.
- Vytvárané weby: `auru.dev`, privátne ukážky na samostatných trasách; apex nie je USC web.
- Vlastník a schvaľovacia autorita: Basterix
- Trinity Anderson: fiktívna AI modelka a tvár Trinity, vždy čestne označená ako AI

## Ako dokumentáciu udržiavať

- Každá zmena systému aktualizuje príslušnú sekciu v tom istom commite. Dodržiavaj [jednu aktuálnu a jednu predchádzajúcu zálohu](documentation-retention.md); staršie snapshoty neuchovávaj v aktívnej vetve.
- Stavové tvrdenia majú dátum a dôkaz; zastarané tvrdenia sa opravujú, nie kopírujú ďalej.
- Jeden píše, druhý overuje. Handoff: Projekt / Vlastník / Commit-verzia / Dôkaz / Stav / Ďalší krok.
- Žiadne secrets, heslá, tokeny ani súkromné údaje v dokumentácii ani vo verejných issues.

## Stav a dôkaz · 24. 12. 2026

Dokumenty 01–07 obsahujú aj historické návrhy, nie potvrdenie živých funkcií. Naposledy overené `ac65103`, Worker `aebd3968`, úspešný Cloudflare build, 100 % prevádzky; GitHub CI ostáva neúspešné. USC retest vytvoril šesťstranovú privátnu webovú ukážku cez programovaný renderer, nie autonómne napísaný web. Podrobnosti a hranice sú v [hlavnom README](../../README.md).

Sedemdňový rozvrh bol zrušený. Aktuálna [Coding School](coding-school.md) je postupný vývoj s merateľnými skúškami; prvý samostatný coding test skončil timeoutom. [Academy-7d](academy-7d.md) je historický rozvrh, nie aktívna úloha.

Agent OS v2 plánuje 80 kolónií × 1 250 pozícií = 100 000 logických adries cez 8 AURA služieb. Nie je to počet aktívnych agentov; dispatch nie je potvrdený.

## Nový smer (plán, nie nasadenie)

[Dnešný integrovaný vývojový kandidát – 24.12.](development-24-dec.md) – lokálne zmeny, nie nový živý release.

- Trinity ako univerzálna AI asistentka a pracovné jadro; Anderson ako Face of Trinity.
- Vývojárska pracovňa s projektmi, GitHub prehľadom, editorom, prehliadačom, testami a kontrolovanými nasadeniami.
- Riadenie špecializovaných agentov, pravdivé stavy konektorov, autorizované účty, tréner s overiteľným hodnotením.
- SK/EN rozhranie, Hustle, AI Studio, domény a finančné moduly s jasne oddelenými povoleniami.
- Cieľ 1 miliardy logických adries; škálovanie podľa práce, nie vytváranie miliardy živých agentov. Limitovaný pilot pred rozšírením.
- Civilná robotika a 3D avatar ako dlhodobý smer. Unity zatiaľ bez rozhodnutia.

Pred vývojom over aktuálne zdroje, prekrývajúce sa zmeny tímu a rozpočet. Push na main môže automaticky nasadiť produkciu.
