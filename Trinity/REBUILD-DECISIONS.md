# Trinity: cloudový build a hranice novej architektúry

GitHub `main` je zdroj vydania; Cloudflare je beh služby. Dell môže byť
voliteľný stavový uzol, nie build server. Lokálne, necommitnuté zmeny nie
sú súčasťou cloudového vydania. Nesynchronizovať súbory plošne; najprv
porovnať povolený checkout, zachovať cudzie rozpracované zmeny a vynechať
heslá, seed, tokeny, databázy a osobné exporty.

`scripts/check-trinity-cloud.sh` spúšťa kontrolu grafu závislostí, testy
rebuild/bridge/mobile/wallet a skúšobné zostavenie pre auru.dev a auru.space.
GitHub workflow má len čítanie repozitára, nevyžaduje kľúč Cloudflare a
nič nenasadzuje. Úspešný výsledok znamená build, nie vydanie.

## Rozhodnutia z revízie Gemini

- Jednosmerný tok je pravidlo pre nové funkcie: vstupný Worker → jadro →
  konkrétna úzko vymedzená služba. Aktuálny graf sa overuje podľa
  `rebuild-dependencies.json`; existujúci binding nie je dôkaz, že služba
  beží, a staré Workery sa automaticky neprepisujú.
- Odpoveď modelu, načítaný údaj, návrh, schválenie a vykonanie sú rôzne
  výsledky. Schválenie nepotvrdzuje vykonanie. Blokovaný alebo nedostupný
  krok ukázať priamo, nie doplniť vymyslený výsledok.
- Prihlasovanie ostáva na Cloudflare Access. Klient nesmie získať
  oprávnenie internou hlavičkou ani univerzálnym vlastníckym tokenom.
  Mobilný pilot a čítanie verejného GitHubu ostávajú oddelené od majiteľských
  dát a produkčných platieb.
- Návrhy na znovuzapnutie starého cron-u, automatické zmeny predplatného
  alebo úpravu platobných trás nespúšťať podľa exportu. Najprv treba
  samostatný návrh, skutočné väzby, testovacie dáta a schválenie rozsahu.
  Podpísaný stav Dellu naďalej neznamená prístup k jeho ovládaniu.
