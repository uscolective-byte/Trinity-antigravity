# Trinity Antigravity

Trinity je AI projekt Underground Street Collective. **Ivan Sabo (Basterix) je tvorca pôvodného konceptu, zakladateľ a vlastník projektu.**

Tento repozitár obsahuje Trinity nasadenú na Cloudflare. Osobná Trinity v ChatGPT je samostatná služba: nepreberá automaticky pamäť, prihlásenia ani nástroje do tohto Workera. Slack, Discord a Instagram nie sú miestom, kde beží produkčný Worker.

<!-- trinity-release:start -->
Verzia zdroja: **11.1.0**. Repozitár: [uscolective-byte/Trinity-antigravity](https://github.com/uscolective-byte/Trinity-antigravity), vetva **`main`**.

| Doména | Prostredie | Worker |
|---|---|---|
| auru.space | production | `trinity` |

Tieto údaje sa generujú zo zdrojov a konfigurácie. Aktuálne nasadenie over cez `/health`, `/ready` a commit tag; nejde o živý stav integrácií.
<!-- trinity-release:end -->

## Čo skutočne beží na Cloudflare

Snímka overená **23. decembra 2026, 03:03 CET**. Over aktuálnu verziu a smerovanie v Cloudflare; táto snímka nie je živý monitoring.

| Verejná adresa | Cloudflare Worker | Úloha |
| --- | --- | --- |
| [auru.space/workspace](https://auru.space/workspace) | `trinity` | Chránený V4 Control Center. Pri zapnutom `TRINITY_UNIFIED_CORE` používa hlavný Worker vlastné rozhranie a scoped chat gateway. |
| [auru.space/handbook](https://auru.space/handbook) | `trinity` | Príručka a moduly; GitHub adapter je samostatne scoped. |
| [auru.dev](https://auru.dev/) | `auru-dev-holding` | Vývojová doména; presné smerovanie jednotlivých ciest over samostatne. |
| [auru.dev/trinity-rebuild/](https://auru.dev/trinity-rebuild/) | `trinity-rebuild-training` | Oddelené chránené tréningové prostredie. |

Schválený release V4: commit [`56d5b603`](https://github.com/uscolective-byte/Trinity-antigravity/commit/56d5b603b9006f9733fdd687a035dcda4a0e575f), Cloudflare Worker version `46620eaf-ad02-40b3-87ee-5e6dfef9b391` (100 % prevádzky, tag zhodný s commitom), build `a5583d77-0443-44ab-97fa-620363c62221` success. Lokálne 19/19 cielených testov V4; zachovaných 179/179 názvov a typov väzieb, bez zmeny Access nastavení v tomto vydaní. GitHub Actions 7/7 neúspešných behov na uvedenom SHA; lokálne testy nie sú náhradou zeleného CI.

**Nevyriešené:** prihlásená relácia vlastníka, živá odpoveď AI, OAuth, fyzický mobil a jednotlivé účty/konektory. Prístupová ochrana ostáva zapnutá. `/health`, `/ready`, `/mcp`, `/connect/meta` zostávajú na pôvodnom Workeri. Odpoveď `200` z health endpointu nie je dôkaz funkčného účtu.

Historický dôkaz 17.12.: commit `ac591c9`, Worker `f9f83739-71f2-4684-9171-678002fe0e2c`, serverový čas a výpočet 21 × 2 boli vtedy overené. Nemožno tým potvrdiť aktuálne prihlásenie ani chat.

## Konfigurácia: GitHub a Cloudflare

| Čo hľadáš | Kde je zdroj |
| --- | --- |
| Hlavný Worker a jeho build | [Trinity/wrangler.jsonc](Trinity/wrangler.jsonc), vstup [Trinity/src/main-core-entry.mjs](Trinity/src/main-core-entry.mjs) |
| Smerovanie a chránený chat | [main-core-routing.mjs](Trinity/src/main-core-routing.mjs), [index.rebuild.js](Trinity/src/index.rebuild.js), [overenie Access](Trinity/src/rebuild-access.js) |
| Pôvodný obslužný kód | [Trinity/src/index.js](Trinity/src/index.js), importovaný hlavným vstupom; nie je to samostatná náhrada nového vstupu |
| Produkčné rozhranie a tréning | [wrangler.rebuild-portal.jsonc](Trinity/wrangler.rebuild-portal.jsonc), [wrangler.rebuild-stage.jsonc](Trinity/wrangler.rebuild-stage.jsonc) |
| Koreňové zrkadlo konfigurácie | [wrangler.jsonc](wrangler.jsonc); generuje ho [sync-root-wrangler.mjs](scripts/sync-root-wrangler.mjs), neupravuj ho ručne |
| Build a pravidlá vydávania | [Build](docs/trinity/build.md), [nasadenie a migrácie](docs/runbooks/deploy-and-migrate.md), [kontrola vlastníctva domén](scripts/check-trinity-domain-ownership.mjs) |

Cloudflare drží aktívne verzie, trasy, Access, živé väzby a tajomstvá. GitHub drží zdrojový kód, deklarovanú konfiguráciu a testy. Súbor Wrangler sám osebe nepreukazuje, čo je nasadené.

`TRINITY_MAIN_CHAT_DIRECT=true` je v overenom nasadení nastavené **v Cloudflare**. Pri ďalšom vydaní zachovaj nastavenia potrebné pre Access, model a stav PC; over aj samotný prepínač. Nový balík nesmie potichu stratiť väzby, zmeniť východiskové smerovanie ani skopírovať produkčné tajomstvá do tréningu alebo GitHubu. Over najprv verziu a väzby kandidáta, potom v prihlásenej relácii otestuj `/cas`, kalkulačku a postup, ktorý vydanie mení.

## Funkcie a hranice

| Funkcia | Stav pri poslednom overení |
| --- | --- |
| Chat a lokálne nástroje | Lokálne a historicky overené nástroje; reálna odpoveď V4 s reláciou vlastníka zatiaľ neoverená. Dátum a čas vychádzajú zo servera. |
| Jednoduchý web | Historicky overené vytvorenie a stiahnutie HTML. Nie je to zverejnenie webu ani úprava existujúcej verejnej stránky. |
| Hustle | Portál vie pripraviť návrh ponuky. Samostatný e-mailový test potvrdil odoslanie dopytu z USCollective, nie jeho doručenie či spracovanie Trinity. |
| Gmail a prihlásenie | Cloudflare Access chráni portál. Prihlásenie Google, čítanie Gmailu a odosielanie Gmailom sú rôzne oprávnenia. Príjem pošty Trinity nie je potvrdený ako funkčná integrácia. |
| PC Bridge | Stav zobrazuje prijatý signál, keď je dostupný. Signál nepotvrdzuje vzdialené otvorenie súboru ani vykonanie príkazu. |
| MetaMask | [Tréningový modul peňaženky](https://auru.dev/trinity-rebuild/mobile/wallet/) môže po potvrdení zobraziť verejnú adresu a sieť. Nepodpisuje transakcie, neprepína sieť ani nerozhoduje o príjme platieb. |
| GitHub a ostatné konektory | GitHub panel pripravuje zmeny na schválenie. Položka v katalógu alebo uložený názov kľúča nepreukazuje živé spojenie ani úspešný zápis. |
| Tetrakis | [Zdroj kontraktu](contracts/tetrakis/) a [návrh ekosystému](docs/TETRAKIS-WHITEPAPER.md) sú v repozitári. Z týchto súborov ani z nastavenia príjemcu nemožno vyvodiť vydanie, cenu, likviditu alebo prijatú platbu. Staré platby a zmeny siete rieš oddelene. |

## Dokumentácia

- [Antigravity – hlavný index vízie a architektúry](docs/antigravity/README.md) oddeľuje návrh od dôkazu vydania.

- [OMNI-CORE: 7 vrstiev a 35 strategických epikov](Dokumentacia/TRINITY-OMNI-CORE-7-LAYERS.md) je architektonický návrh z 31. októbra 2026. Nie je inventárom dnešného nasadenia.
- [Kompletná architektúra projektu Trinity 11](Dokumentacia/ARCHITEKTURA-TRINITY-11.md) opisuje návrh platformy, tok úlohy, PC Bridge a úlohu Antigravity pri vývoji. Prevádzkový stav porovnaj s prehľadom Cloudflare vyššie.
- [Architektúra projektu](ARCHITECTURE.md) a [API referencia](API_REFERENCE.md) opisujú návrh a rozhrania; nie sú úplným zoznamom živých trás.
- [Prevádzková dokumentácia](docs/trinity/index.md), [prevádzka](docs/trinity/operations.md) a [schvaľovacie tikety](docs/trinity/tickets.md) vysvetľujú konkrétne postupy.
- [Repozitárová príručka](docs/trinity-handbook/README.md) nie je celý rozsiahly balík **Trinity Docs v2**. Balík bol odovzdaný samostatne ako ZIP, jeho vstupný súbor je `Trinity-Docs.html` a detailný prehľad je `Worker-Catalog.html`. Chat ho aktuálne nenačítava.
- [Pokyny Workera](Trinity/README.md), [bezpečnostné hlásenia](SECURITY.md), [vlastníctvo](docs/legal/OWNERSHIP.md), [ochrana údajov](docs/legal/PRIVACY_POLICY.md), [podmienky](docs/legal/TERMS_OF_SERVICE.md) a [licencie](LICENSE). Prítomnosť dokumentu sama osebe nepotvrdzuje jeho zverejnenie ani právnu kontrolu.

## Pred vydaním

Z koreňa repozitára, s nainštalovanými zamknutými závislosťami:

```bash
node scripts/sync-root-wrangler.mjs --check
node scripts/check-trinity-domain-ownership.mjs
bash scripts/check-trinity-cloud.sh
npm --prefix Trinity run build
```

Tieto kontroly nevydávajú novú produkčnú verziu. Push na `main` môže spustiť automatický Cloudflare Build a produkčné nasadenie; schválenie sa preto musí uskutočniť pred zmenou `main`. Pred nasadením porovnaj aktívny Cloudflare build so schváleným commitom z `main`, zachovaj trasu `auru.space/*` na `trinity` a po vydaní over funkčnosť cez skutočné UI. Neoverené výsledky označ ako neoverené; návrh, schválenie a vykonanie nie sú to isté.
