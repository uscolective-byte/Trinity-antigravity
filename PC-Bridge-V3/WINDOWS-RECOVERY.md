# Obnova pripojenia Dellu po čistej inštalácii Windows

Trinity na **auru.space** beží na Cloudflare, nie na Delli. Čistá inštalácia
Windowsu neprepisuje cloudový Worker, doménu ani repozitár. Vypnutý alebo offline
Dell však nemôže hlásiť svoj aktuálny stav. Cloudový portál musí vtedy rozlíšiť
starý signál od pripojenia a nesmie tvrdiť, že PC ovláda.

## Kým je pôvodný Windows k dispozícii

1. Over prihlásenie vlastníka na https://auru.space/ a otvor stránku
   https://auru.space/bridge-status. Ulož odkaz, prístup k účtom a potvrdenú
   revíziu zdrojového kódu oddelene od notebooku. Žiadne tokeny do tohto súboru.
2. V Plánovači úloh skontroluj viditeľnú úlohu pod účtom Windows, ktorý vlastní
   podpisový kľúč, a cestu k jej kontrolovanému skriptu. Úloha môže pracovať
   bez okna, ale má zostať viditeľná a vypnuteľná v Plánovači úloh.
3. Zálohuj len potrebné nesekretné nastavenia, pracovné súbory a prípadné
   neschválené lokálne úpravy. Súkromný kľúč podpisov CNG sa neexportuje.

## Po čistej inštalácii

1. Otvor a over cloudovú Trinity aj pred tým, ako nastavíš Dell. Ak funguje
   iba cloud, to je očakávané: Bridge sa obnovuje samostatne.
2. Obnov skontrolovaný checkout a lokálnu bránu z dôveryhodného zdroja. Over,
   že lokálny /health odpovedá z 127.0.0.1:8791 a hlási Trinity Local Gateway
   v stave ready. Neotváraj lokálny port na internete, nepripájaj starý
   obojsmerný most a nespúšťaj nasadzovacie skripty len kvôli obnove heartbeat.
3. Pod účtom, pod ktorým bude úloha bežať, spusti
   `PC-Bridge-V3/training-heartbeat.ps1 -Enroll`. Vypíše iba verejný JWK.
   Uisti sa, že patrí zamýšľanému Dellu, a nech vlastník autorizovane
   nahradí verejný kľúč na vyhradenom Worker-i stavu. Produkčný portál,
   prístupovú politiku a ostatné väzby pritom nemeň.
4. Spusti ten istý skript bez argumentov. Očakávaj HTTP 204 a nový podpisový
   signál na /bridge-status. Až potom obnov viditeľnú úlohu odosielania
   heartbeat v Plánovači úloh pod tým istým účtom, s bežnými právami a bez
   uloženého hesla. Over ďalší signál po novom prihlásení do Windowsu.
5. Úlohu môžeš vypnúť v Plánovači úloh. Na odvolanie zariadenia zruš jeho
   verejný kľúč vo vyhradenej službe. Neznamená to zrušenie Trinity.

Čistá inštalácia nie je testovaná týmto dokumentom a lokálna úloha ani jej
kľúč ju automaticky neprežijú. Prevádzka cloudovej Trinity závisí od
fungujúceho hostingu, domény a prístupu vlastníka.
