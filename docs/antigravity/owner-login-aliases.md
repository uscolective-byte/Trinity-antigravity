# Jeden Basterix Owner — päť samostatne overených prihlasovacích identít

Stav: samostatný návrh nad schválenou verziou `b5001d3`; nie živé
potvrdenie prihlásenia cez všetkých päť účtov. Pri zavedení nezavádza nové heslá,
OAuth účty ani databázové migrácie a nemení pravidlá Cloudflare Access.

- `ACCESS_OWNER_EMAIL` ostáva jediný primárny identifikátor; `ACCESS_OWNER_ALIASES`
  obsahuje päť výslovne schválených identít. Samostatný zoznam
  `ACCESS_ADDITIONAL_OWNERS` obsahuje zvyšné štyri povolené identity. Oba zoznamy
  musia presne súhlasiť, byť bez duplicít a mať platné e-mailové hodnoty. Chýbajúci
  alebo chybný druhý zoznam nezvyšuje práva dodatočného účtu.
- Použije sa iba serverom overená Cloudflare Access identita (existujúce overenie
  edge identity alebo kryptograficky podpísaného JWT s presným issuerom,
  publikom a dobou platnosti). Meno či e-mail uvedené v správe, URL, formulári alebo
  neoverených hlavičkách neudeľujú owner práva.
- Owner je jeden Basterixov projektový profil. Explicitne overené aliasy majú
  rovnaké existujúce owner-only schopnosti chráneného workspace (návrhy kódu,
  Evolve, vlastný súkromný demo náhľad). Primárny účet ostáva označený odlišne
  od aliasu. Žiadny model nezíska prihlasovacie údaje alebo oprávnenia na nástroje.
- `/account/profile` a `/profile` používajú jednu existujúcu kanonickú preferenčnú
  D1 položku primárneho účtu. Individuálne staršie preferenčné položky sa automaticky
  nemigrujú ani nemažú. Nezjednocuje sa súkromná pamäť, externé účty ani história.
- Relácia, CSRF overenie a schvaľovacie lístky zostávajú viazané na skutočnú overenú
  identitu prihlásenia. Evolve zobrazuje lístky danej relácie. Alias nemôže použiť
  schvaľovací lístok iného loginu ako oprávnenie na vykonanie akcie. Kritické
  akcie naďalej vyžadujú konkrétne overenie.
- Bezpečný vstup: otvor vlastnú `https://auru.space/workspace` a dokonči overenie e-mailu
  priamo cez chránený Cloudflare Access. Nikdy nezadávaj heslo do chatu, Slacku,
  profilovej prezývky, D1 alebo dokumentácie. Profilový formulár ukladá iba
  prezývku a zameranie. Prihlasovanie cez jedno z povolených e-mailov sa má
  potvrdiť na skutočnom zariadení používateľa; serverový test používa syntetické
  tokeny, nie cudzie heslá.

## Oddelené legacy prihlásenie

Staršie OAuth/Google a heslové API a ich `TRINITY_OWNER_EMAILS`,
`TRINITY_ADMIN_EMAILS`, `GOOGLE_OWNER_RECOVERY_EMAIL`, účet, heslo, D1 relácie a
externé konektory zostávajú nezmenené. Legacy owner brána vyžaduje aj súhlas
s vlastným existujúcim overením a reláciou pre ten istý e-mail; nie je automatickým
prechodom z Access aliasu do starého API. Najmä nový Access alias týmto nezíska
neoverené staršie OAuth heslové oprávnenia. Nie je potrebné zavádzať ani uchovávať
ďalšie heslo pre tento chránený portál.

## Lokálne a živé overenie

`node --test Trinity/tests/owner-aliases.test.mjs` používa skutočnú bránu workspace,
syntetické overené edge identity, testovacie RSA podpisy a lokálnu SQLite databázu.
Overuje všetkých päť, jednu kanonickú profilovú položku, samostatné schválenia,
absentujúcu/chybnú konfiguráciu a zamietnutie prepísanej identity a neznámych
účtov. Po schválenom deployi porovnať hash commitu, režim a presné väzby Workera,
nezmenené Access pravidlá a živé prihlásenie každého účtu priamo jeho vlastníkom.
