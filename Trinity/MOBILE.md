# Trinity: mobilný klient a konektory

[Jedna Trinity – spoločné nástroje, príkazy a overenie prevádzky](docs/JEDNA-TRINITY.md)

Mobil je rozhranie jednej cloudovej Trinity. Nevyžaduje Dell, nekopíruje
oprávnenia vlastníka a nevytvára druhú pamäť. Pilot je na
`auru.dev/trinity-rebuild/mobile/` za existujúcim prístupom pre tréning.
Nie je to verejná registrácia ani aplikácia vydaná v obchode.

| Vrstva | Pilot | Hranica |
| --- | --- | --- |
| Jadro | Odkaz na chránený cloudový chat | Chat nie je univerzálny vykonávač nástrojov |
| Vývoj | Čítanie názvu, vetvy, hviezdičiek a stavu archívu verejného repozitára priamo z GitHub API | Bez tokenu, súkromných repozitárov a zápisu |
| Hustle | Odkaz na existujúci formulár návrhu ponuky | Bez odoslania, publikovania alebo platby |
| Sociálne siete | Meta/Instagram, WhatsApp, LinkedIn, Discord evidované ako nepripojené | Pripojenie až po súhlase konkrétneho používateľa pre konkrétny účet |
| Tvorba | Zatiaľ nepripojené externé nástroje | Základný návrh môže pripraviť cloudový chat |
| Tetrakis | Zatiaľ mimo mobilného pilotu | Bez vydania tokenu, nákupu či presunu aktív |
| Šifrované správy | Zatiaľ mimo pilotu | HTTPS nie je end-to-end šifrovanie správ |

## Cieľová architektúra

- **Mobil**: zámer a náhľad → **jadro**: politika a smerovanie → **konektor**:
  overené vlastné oprávnenie používateľa → **doklad**: potvrdenie výsledku.
  Návrh nie je potvrdenie vykonania a tréningové cvičenie nie je produkcia.
- **Agenti**: Myco je príklad oddelenia koordinátora a vykonávateľov, nie
  nasadená závislosť. Koordinátor priraďuje jednu úlohu jednému agentovi,
  odovzdáva len potrebné údaje a zbiera nezávislý výsledok. Na mobil sa vracia
  stav úlohy a dôkaz, nie voľný prístup k iným agentom či účtom.
- **Účty**: pred pozvaním ďalších ľudí oddeliť identity, údaje, súhlasy,
  účtovné kvóty a odpojenie účtu. Overiť krížový prístup dvoch účtov a
  neumožniť bežnému používateľovi dediť vlastnícke oprávnenia.
- **Konektory**: najprv bezpečná čítacia operácia, potom samostatná kontrola
  oprávnení pre každý zápis. Pri odoslaní či publikovaní používateľ uvidí
  presný obsah a cieľ; stav „odoslané“ vznikne až po potvrdení poskytovateľa.
- **Tetrakis a správy**: token, platobné operácie a klientské šifrovanie majú
  vlastné hranice, overenia aj súhlasy. Nikdy nezdieľať peňaženkové alebo
  šifrovacie súkromné kľúče s koordinátorom.

Primeraný prvý test: otvoriť pilot na úzkom displeji, vyhľadať `nodejs/node`,
overiť skutočnú odpoveď GitHubu, a potom bez prístupu zopakovať web aj API.
Mobilný pilot nepoužíva cache súkromného obsahu ani nesľubuje offline funkciu.

## Jeden trezor, samostatné oprávnenia

Cloudflare Secrets Store je centrálny trezor servisných kľúčov. Repozitár
obsahuje iba schému a názvy väzieb, nikdy hodnoty kľúčov. Kľúč sa pripojí iba
k serverovému Workeru daného konektora a iba v správnom prostredí. Prístup
k sociálnej sieti zákazníka nie je globálny servisný kľúč; ide o samostatný
súhlas konkrétneho účtu a používateľa. Mobil ani chat kľúče nedostanú.
GitHub čítanie verejných repozitárov v tomto pilote kľúč nepotrebuje.

Prevádzkový tok Hustle: schválený rozsah služby → funkčná ukážka → kontrola
doručenia skúšobného dopytu → ponuka na schválenie → zákazka. Prvý kandidát
je mobilný miniweb autoservisu s dopytom na termín, nie platená reklama ani
automatická rezervácia. Žiadny krok sa neoznačí za zaplatený bez dokladu.

## Peňaženka: kontrola účtu, nie presmerovanie platieb

Chránený pilot `/trinity-rebuild/mobile/wallet/` zobrazuje skrátený účet a
sieť z používateľovej peňaženky až po jeho potvrdení. Nepodpisuje správy ani
transakcie, neukladá adresu do Workeru, nič nekupuje a nemení vybranú sieť.
Výber účtu v prehliadači nie je dôkaz vlastníctva pre platobný terminál.
Na mobile použite prehliadač MetaMask, pokiaľ je potrebný jej poskytovateľ.

- **Tetrakis:** kód kontraktu v repozitári nie je dôkaz vydania. Pred
  zobrazením tokenu alebo prijatím platby overiť sieť, adresu kontraktu a
  zdroj dôkazu o nasadení. Testovacia Base Sepolia nie je Base Mainnet.
- **Starý Polygon:** žiadny prechod na Base bez overenia pôvodného príjemcu
  každého otvoreného dopytu. Neodvodzovať ho z nového pripojeného účtu.
- **Revolut:** Revolut Pro faktúry sa nastavujú v oficiálnej aplikácii
  používateľa. Samostatný Revolut Business Merchant API vyžaduje príslušný
  schválený účet; odkaz na návod nie je napojenie API ani verifikácia účtu.
- **Trezor:** seed a súkromné kľúče patria iba do peňaženky používateľa.
  Servisné kľúče povolených poskytovateľov sa spravujú oddelene na serveri.

Pred povolením tokenových platieb musí každý nový dopyt obsahovať nemennú
trojicu: presné ID siete, overenú adresu kontraktu a potvrdenú adresu
príjemcu. Výmena účtu v náhľade túto trojicu nesmie doplniť, zmeniť ani
prepísať. Staré dopyty bez pôvodného príjemcu zostávajú blokované.
