# Trinity Antigravity

[Jedna Trinity – spoločné nástroje, príkazy a overenie prevádzky](Trinity/docs/JEDNA-TRINITY.md)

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

Snímka overená **17. decembra 2026**. Aktuálny stav sa môže zmeniť; overuj aktívne verzie a smerovanie v Cloudflare, nie len obsah tohto súboru.

| Verejná adresa | Cloudflare Worker | Úloha |
| --- | --- | --- |
| [auru.space](https://auru.space/) | `trinity` | Hlavný produkčný Worker. Prijíma požiadavky na doméne a obsluhuje `POST /api/chat` priamo, bez druhého Workera v ceste chatu. |
| [auru.space/handbook](https://auru.space/handbook) a ďalšie stránky rozhrania | `trinity` → `trinity-rebuild-portal` | Produkčné rozhranie a moduly, ktoré hlavný Worker deleguje cez internú väzbu. Nie je to samostatná verejná Trinity. |
| [auru.dev](https://auru.dev/) | `auru-dev-holding` | Úvodná stránka vývojovej domény. Doména nie je celá jediná aplikácia. |
| [auru.dev/trinity-rebuild/](https://auru.dev/trinity-rebuild/) | `trinity-rebuild-training` | Samostatná chránená tréningová verzia. Ďalšie presné cesty na auru.dev môžu patriť iným Workerom. |

Predchádzajúci záznam o produkčnom chate: commit [`ac591c9`](https://github.com/uscolective-byte/Trinity-antigravity/commit/ac591c954fdf6bfbdba475ad4ff31d3be1ce35a4), vo vtedajšom nasadení verzia Workera `f9f83739-71f2-4684-9171-678002fe0e2c`, nasadenie `fac42779-dfbc-411b-a21f-0caac4c12b54`. Pri nasadení sa zachovalo **164** pôvodných väzieb a pridalo **10** nastavení a väzieb pre priame vybavovanie chatu. Naživo prešli otázka na aktuálny slovenský čas a výpočet `/vypocitaj 21 * 2` → `42`.

`/health`, `/ready`, `/mcp` a `/connect/meta` zostali na pôvodnom Workeri. Odpoveď `200` z `/health` nepreukazuje, že funguje prihlásenie, živý chat, pošta alebo konkrétny konektor.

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
| Chat a lokálne nástroje | Chat odpovedal na auru.space. Dátum a čas pochádzajú zo servera v pásme Europe/Bratislava, nie z odhadu modelu. |
| Jednoduchý web | Overené vytvorenie a stiahnutie HTML. Nie je to zverejnenie webu ani úprava existujúcej verejnej stránky. |
| Hustle | Portál vie pripraviť návrh ponuky. Samostatný e-mailový test potvrdil odoslanie dopytu z USCollective, nie jeho doručenie či spracovanie Trinity. |
| Gmail a prihlásenie | Cloudflare Access chráni portál. Prihlásenie Google, čítanie Gmailu a odosielanie Gmailom sú rôzne oprávnenia. Príjem pošty Trinity nie je potvrdený ako funkčná integrácia. |
| PC Bridge | Stav zobrazuje prijatý signál, keď je dostupný. Signál nepotvrdzuje vzdialené otvorenie súboru ani vykonanie príkazu. |
| MetaMask | [Tréningový modul peňaženky](https://auru.dev/trinity-rebuild/mobile/wallet/) môže po potvrdení zobraziť verejnú adresu a sieť. Nepodpisuje transakcie, neprepína sieť ani nerozhoduje o príjme platieb. |
| GitHub a ostatné konektory | GitHub panel pripravuje zmeny na schválenie. Položka v katalógu alebo uložený názov kľúča nepreukazuje živé spojenie ani úspešný zápis. |
| Tetrakis | [Zdroj kontraktu](contracts/tetrakis/) a [návrh ekosystému](docs/TETRAKIS-WHITEPAPER.md) sú v repozitári. Z týchto súborov ani z nastavenia príjemcu nemožno vyvodiť vydanie, cenu, likviditu alebo prijatú platbu. Staré platby a zmeny siete rieš oddelene. |

## Dokumentácia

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

Tieto kontroly nevydávajú novú produkčnú verziu. Pred nasadením porovnaj aktívny Cloudflare build so schváleným commitom z `main`, zachovaj trasu `auru.space/*` na `trinity` a po vydaní over funkčnosť cez skutočné UI. Neoverené výsledky označ ako neoverené; návrh, schválenie a vykonanie nie sú to isté.

## Spoločný chat v pracovnej verzii

Zmeny v tejto časti vyžadujú nové nasadenie. [Porovnanie funkcií](ARCHITECTURE.md#spoločný-chat) a [rozhrania](API_REFERENCE.md#spoločný-chat) opisujú pracovný kód. Spusti `npm run test:unified-chat` v koreni projektu. Rovnakú kontrolu obsahuje Trinity CI.

### Práca Trinity na pozadí

V hlavnom Workeri spúšťa plán `*/30 * * * *` kontrolu služieb, spracovanie incidentov, analýzu úloh, vyhodnotenie chýb a kontrolu, či je čas na ďalší sken kódu. Denné spúšťače o 00:00 a 11:00 UTC vykonávajú len kontrolu služieb a incidentov. Opakované doručenie jednej udalosti môže cyklus zopakovať.

Pri overení použi v priamom chate vlastníka na `/api/chat` príkaz `/automatizacia`. Číta posledný záznam `background_cycle` z D1. Čas označuje plánovaný termín v UTC. Ak záznam chýba alebo je starý, over udalosti Cron v Cloudflare a zápis do D1. Príkaz nespúšťa ďalšiu úlohu.

Stav `returned` znamená návrat funkcie bez výnimky. Stav `scheduled` odkladá sken, `not_configured` označuje chýbajúcu konfiguráciu a `failed` zlyhanie kroku. Pred tvrdením o zmene kódu over konkrétny commit a nasadenú verziu samostatne.
