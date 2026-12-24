# Matrix Crew — 10 poradných AI identít

Kandidát nad commitom `b5001d316014d2969a4e670cd2178e7a93bd8439`. Toto nie je dôkaz nasadenia ani účasti samostatných agentov.

| Identita | Úloha | Požadovaný dôkaz pri skutočnom vykonaní |
|---|---|---|
| Agent Smith · `agent-smith` | Obranná bezpečnosť, prístupové hranice, regresie | Reprodukovateľný bezpečnostný test a výsledok |
| Niobe · `niobe` | Architektúra, moduly a rozhrania | Zdroj požiadaviek, schéma a akceptačné kritériá |
| Tank · `tank` | Backend, build, rollback | Commit/diff, testy a verzia build |
| Switch · `switch` | UI, mobil, prístupnosť | Návrh/snímka a skutočný test zariadenia |
| Keymaker · `keymaker` | Konektory, autorizácia, diagnostika | ID konektora, čas a doklad neškodného volania |
| Dozer · `dozer` | Web, pracovná fronta a úlohy | Artefakt, URL, test; job ID a doklad vykonania |
| Link · `link` | Dáta a izolácia účtov | Schéma a výsledok testov izolácie |
| Sati · `sati` | Dokumentácia 1 + 1, aktuálnosť, pôvod | Cesta, verzia dokumentu a kontroly |
| Merovingian · `merovingian` | Hustle, obchodný dopyt a ekonomika | Zdroj, dátum a stav dopytu; potvrdený príjem/náklady |
| Seraph · `seraph` | Návrh nezávislej kontroly a protidôkazov | Reprodukovateľné údaje nezávislého overovateľa |

## Kontrakt a používanie

Každá fiktívna pomenovaná AI rola má stabilné interné ID `trinity-specialist:<id>`, účel, logiku rozhodovania, úlohu, návrhové schopnosti, explicitné oprávnenia a požadovaný dôkaz. Zdroj kontraktov: `Trinity/src/specialist-roles.mjs`.

- `/tim` zobrazí existujúce poradné roly aj Matrix Crew.
- `@` v pracovnom chate ponúkne všetkých desať samostatne pomenovaných rolí. Výber iba vloží príkaz; sám ho neodošle.
- `/agent tank profil` zobrazí pevný kontrakt bez volania modelu.
- `/agent tank report` zobrazí neoverený stav samostatnej práce. Nevymyslí poslednú úlohu, históriu, dokončenie ani pripojené účty.
- `/agent tank Navrhni opravu API` po existujúcom overení Access použije spoločný textový model s kontraktom konkrétnej roly. Výsledok má pevný serverový pôvod `specialist-advisory`, stav `draft`, prázdne `actionReceipts` a výslovne neoverené vykonanie, samostatný agent a externú identitu. Odpoveď modelu nie je dôkaz vykonanej akcie ani nezávislej kontroly.

Oprávnenia dávajú iba spracovanie dodaného vstupu a generovanie návrhu. Nepovoľujú externé čítanie, tajomstvá, zmeny, vykonanie príkazov, nasadenie, schválenie, odosielanie, platby ani dispatch na pozadí. Každá rola má odlišné zadanie, ale nie vlastný Worker, model, pamäť, frontu alebo účet. Existujúci register 46 implementovaných rolí a Agent OS zostávajú nezmenené; nový poradný katalóg nevytvára 10 ďalších exekučných oprávnení ani neprepisuje vzdelávacie pridelenia.

## Externé prepojenia — ďalší overiteľný krok

Slack, Discord a Replit nemajú v týchto kontraktoch vytvorené alebo pripojené individuálne identity (`externalIdentities` sú `null`). Neoznačuj ich za aktívne:

- **Slack:** autorizovať oficiálnu Slack aplikáciu s minimálnymi rozsahmi a overiť členstvo v správnom kanáli. Buď samostatný bot per identita, alebo jeden skutočný bot s jasne označenou rolou v texte. Spoločný bot nepredstiera individuálneho odosielateľa.
- **Discord:** vytvoriť/pripojiť schválenú aplikáciu a minimálne oprávnenia konkrétneho servera a kanála. Oddeliť prijatie pokynu, návrh a skutočné odoslanie.
- **Replit:** oficiálne autorizované pracovné prostredie s obmedzením projektu a bezpečným runnerom. Nezamieňať existenciu projektu za beh kódu či nasadenie.

Až po reálnom schválenom pripojení a neškodnom teste konkrétnej identity môže evidovaný záznam obsahovať provider-issued ID, dátum, stav oprávnení a doklad volania. Neuchovávať kľúče, heslá ani tokeny v chate alebo dokumentácii. Vykonávací systém vyžaduje samostatný bezpečný návrh fronty, izolácie, storna, limitov a dôkazov.

## Overenie kandidáta

Lokálne testy kontrolujú jedinečné ID a zamietnuté oprávnenia, existujúce brány Access/origin, statické profily a reporty bez modelu, individuálny textový návrh cez spoločný model, pevný stav dôkazov, odmietnutie falšovaných potvrdení, `@` dopĺňanie a kompatibilitu so staršími rolami. Cielené regresné testy: 16/16, celý portálový balík (workerd/D1): 74/74, Wrangler dry-run build úspešný. Externé služby, nezávislý agent, fyzické mobilné zariadenie, živý model a nasadenie neboli overené.
