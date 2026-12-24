# Jedna Trinity

Trinity je jeden asistent. Používateľ komunikuje s hlavným Workerom `trinity` na `auru.space`. Classic a Workspace sú dve rozhrania. Agent vykoná konkrétnu úlohu cez internú väzbu. Každé rozhranie musí overiť vlastnú reláciu. Zdieľanie nástrojov neudeľuje prístup k histórii iného používateľa.

## Čo môže vlastník vyskúšať

| Správa v chate | Odkiaľ pochádza odpoveď | Ako ju čítať |
| --- | --- | --- |
| `/system` | Katalóg hlavného Workera a posledná kontrola v D1 | Počet väzieb sa môže líšiť od počtu služieb. Viac názvov môže smerovať na jednu službu. |
| `/system trinity-agent-researcher` | Filter katalógu podľa názvu služby alebo väzby | Súhrnný počet kontrol patrí celej kontrole. Chýbajúca chyba nepotvrdzuje zdravie konkrétnej služby. |
| `/automatizacia` | Posledný záznam `background_cycle` | Skontroluj čas UTC a výsledok každého kroku. Príkaz cyklus nespúšťa. |
| `/výskum Bratislava` alebo `/research Bratislava` | Výskumný Worker cez `RESEARCHER_SERVICE` | Najviac tri výňatky s odkazmi. Verejná téma do 200 znakov odchádza na slovenskú Wikipédiu, pri prázdnom výsledku aj na anglickú. Neposielaj súkromné údaje. |
| `/memory` | Dostupná pamäť danej relácie | Najprv skontroluj dostupnosť. História Classic sa automaticky neimportuje. |

Telegram používa rovnaké vyhľadávanie cez `/research` a rovnaký zoznam väzieb cez `/fleet`. Telegram má vlastnú kontrolu oprávnených používateľov. Mobilný pilot používa tréningové prostredie. Príkazy vlastníka tam nemusia byť k dispozícii.

## Ako prechádza požiadavka systémom

1. [Vstup](../src/main-core-entry.mjs) zachováva spracovanie udalostí hlavného Workera. Classic pred odovzdaním textu kontroluje pôvod a identitu vlastníka.
2. [Smerovanie](../src/main-core-routing.mjs) pri zapnutom `TRINITY_UNIFIED_CORE` používa lokálny portál s výnimkou vyhradenej cesty GitHubu. Pri vypnutom prepínači môže `TRINITY_MAIN_CHAT_DIRECT` obslúžiť obe chatové cesty priamo. Inak požiadavka smeruje cez `REBUILD_PORTAL_CORE`.
3. [Chat](../src/index.rebuild.js) overí oprávnenie vlastníka. [Nástroje](../src/owner-tools.mjs) poskytujú iba konkrétne funkcie. Chat pri výskume neodovzdáva históriu, cookies, databázový prístup ani prihlasovacie údaje.
4. [Výskumník](../../trinity-agent-researcher/src/index.ts) vyhľadá tému na pevne zvolených doménach. Adresa vložená do otázky sa spracuje ako text. Výňatky sú externé údaje. Nepoužívajú sa na riadenie systému, úpravu kódu ani automatické učenie.
5. [Plánovač](../src/background-cycle.mjs) spracuje polhodinový cyklus. Zlyhanie jedného kroku nesmie potlačiť ďalšie nezávislé kroky. Zápis do D1 môže zlyhať. Vtedy over chyby Cron v Cloudflare.

## Pridanie alebo zmena služby

Zdrojom konfigurácie je [Trinity/wrangler.jsonc](../wrangler.jsonc). V poli `services` zadaj existujúci cieľ a jednoznačný názov väzby. Over zmluvu služby, oprávnenia, časový limit a správanie pri výpadku. Pre verejné rozhranie pridaj úzku funkciu v `owner-tools.mjs`. Nevystavuj všeobecné volanie ľubovoľnej cesty podľa textu modelu.

Z koreňa repozitára spusti nasledujúce kontroly s Node.js 24.

```sh
node scripts/sync-trinity-services.mjs
node scripts/sync-root-wrangler.mjs
node Trinity/scripts/secrets-store-doctor.mjs
npm run test:unified-chat
npm --prefix Trinity test
```

Porovnaj každú dvojicu binding a service s aktívnym nastavením Cloudflare. Test katalógu porovnáva lokálne súbory. Kontrola Secrets Store overuje len metadáta konfigurácie. Samotné pridanie väzby nesprístupní agentovi nové akcie.

## Stav a vydanie

Pri kontrole účtu Basterix31 bolo v zozname 81 Workerov. Všetkých 64 väzieb v konfigurácii hlavného Workera smerovalo na rovnakých 58 cieľov ako nastavenia v Cloudflare. Zvyšok zahŕňa hlavný Worker, staging, tréning a samostatné služby. Celý účet nie je zoznamom nástrojov pre chat.

Pred vydaním zaznamenaj aktívne verzie oboch Workerov. Najprv over výskumníka v izolovanom prostredí, potom hlavný Worker s jeho väzbou. Otestuj zamietnutie neprihlásenej požiadavky, výpadok zdroja, oba chaty a záznamy D1. Skontroluj zachovanie Access, trás, pamäte, plánov a existujúcich premenných. Pri chybe obnov predchádzajúcu verziu hlavného Workera a potom kompatibilnú verziu výskumníka. Produkčný stav potvrď až po kontrole aktívnych verzií a reálnych odpovedí.

Návrh vychádza z [rozdelenia úloh Myco](https://myco.sh/architecture/actors-and-boundaries) a [odporúčaní Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/). Myco nie je závislosťou projektu.
