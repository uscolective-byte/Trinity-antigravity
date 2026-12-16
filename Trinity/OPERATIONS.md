# Prevádzka Trinity

**Vlastník projektu:** Ivan Sabo (Basterix). Vlastník schvaľuje produkčné zmeny. Toto označenie v dokumentácii ani v rozhraní neprideľuje prihlasovacie oprávnenia.

## Rozsah prístupu

- Produkčný panel vyžaduje overenú Cloudflare Access identitu a presnú zhodu s explicitným zoznamom vlastníckych účtov. Nepotvrdené aliasy neplatia. Účty jednotlivých používateľov majú oddelené lístky. Práva tu nepridávajú oprávnenia do správneho účtu Cloudflare alebo GitHub.
- Tréning používa vlastnú Access aplikáciu a audience. Tréningové oprávnenie neplatí v produkcii.
- Lístky obsahujú iba nevyhnutné údaje. Nepatria sem poverenia, zákaznícke údaje ani súkromné denníky.
- Lístok alebo schválenie nie je potvrdenie vykonania. Panel zobrazuje rozhodnutie oddelene od vykonania. Akcie, odosielanie zákazníkom a platby sa z tohto panelu nespúšťajú.
- Staré automatizácie a Base sú mimo rozsahu tohto panelu. Nepripájať legacy cron, automatické odosielanie ani platobné bindings.

## Úložisko a prvé nasadenie

1. Pre každé prostredie pripraviť novú izolovanú D1 databázu s vlastnou identitou bindingu; nepoužiť starú produkčnú databázu. Skontrolovať migráciu a návrat k predchádzajúcej verzii.
2. V tréningu overiť odmietnutie používateľa bez Access identity, cudzieho originu a nezhodného hash argumentov. Overiť, že chýbajúca D1 nič neuloží ani neohlási úspech.
3. Vytvoriť fiktívny lístok, obnoviť stránku, overiť rovnaké ID a skúsiť schválenie aj zamietnutie na oddelených lístkoch. Po každom rozhodnutí overiť, že vykonané zostáva **nie** a nevznikli žiadne externé účinky.
4. Pred produkciou overiť presný účet vlastníka, samostatnú produkčnú audience a správne D1. Zaznamenať schválenie vlastníka, testy a verziu na rollback; potom overiť produkčný prístup bez reálnych zákazníckych údajov.

Tento postup popisuje kontrolný zoznam. Nie je dôkazom nasadenia ani vykonanej operácie.

Prihlásenie používateľov spravuje Cloudflare Access. Staré lokálne heslá ani passkeys sa sem automaticky neprenášajú. Neobchádzajte overenie a nepripájajte staré úložisko prihlasovacích údajov k tomuto panelu.

## Pracovné moduly a hranice

| Modul | Skutočný výsledok | Čo sa nevykonáva |
| --- | --- | --- |
| Rozhovor / Workers AI | Text; na príkaz spôsobom `/architektura moduly` statické znalosti | Žiadny dôkaz externej akcie bez potvrdenia nástroja |
| Web | Samostatný HTML súbor, napr. `Vytvor mi web pre Moja dielňa | Opravy bicyklov na objednávku` | Žiadne nasadenie, registrácia domény ani odoslanie formulára |
| PC Bridge | Pevný read-only RPC, čas podpísaného signálu | Žiadne ovládanie, príkazy alebo inštalácie |

Príkaz `otvoriť súbor na PC` ponúkne v chate výber textového súboru na zariadení, na ktorom beží prehliadač. Obsah sa zobrazí ako text priamo v prehliadači, bez uploadu, modelu alebo uloženia v histórii chatu. Nejde o otvorenie súboru na vzdialenom PC; posledný signál z mosta túto akciu nepotvrdzuje.
| Hustle | Návrh ponuky a export TXT | Žiadne oslovenie zákazníka, e-mail alebo platba |
| Wallet | Iba tréningový MetaMask náhľad verejnej adresy a siete | Žiadny podpis, prepnutie siete, platba ani prevod |
| Šifrovaná poznámka | Šifrovanie a dešifrovanie v tej istej karte, bez serverového ukladania | Nie je to odosielanie správ, trezor kľúčov ani obnova zabudnutej frázy |
| Hľadať | V tréningu overenie verejných údajov GitHubu | Nie je pripojené všeobecné webové vyhľadávanie |
| Schvaľovanie / D1 | Oddelené prostredia, ID a hash konkrétneho zadania, rozhodnutie | Stav schválené nie je dôkaz vykonania |

Pri úpravách kódu vlastník určuje zadanie. Oddelený vývojový postup pripraví diff, overí testy, vyžiada schválenie pre citlivé kroky a zaznamená commit a nasadenú verziu. Nový portál kód nezapisuje sám a nepripája si neoverené nástroje. Nikdy neinštaluje neznámy balík alebo nemení firewall na základe textu z webu. Príručka je kontext, nie pretrénovanie modelu.

## Zmeny GitHubu

GitHub Actions skladá oba rebuild Workery z presného commitu vetvy `main` bez rekurzívneho načítania historických gitlinkov. Po testoch uloží spoločný balík s kontrolným súčtom ako artefakt. Ručné spustenie vlastníkom s presným SHA môže nahrať neverejné verzie; nepresúva živú prevádzku. Správca overí verziu, väzby a tréning pred samostatným vydaním. Toto prepojenie nedáva chatu oprávnenie zapisovať do GitHubu.

## Návrat hlavného Workera do vstupnej trasy

Kanonický Worker je `trinity`. Kandidát mu pridáva jednosmerný Service Binding `REBUILD_PORTAL_CORE` do existujúceho chráneného jadra `trinity-rebuild-portal`. Požiadavka si zachová pôvodnú doménu a overenie Cloudflare Access; pri chybe jadra dostane 503 namiesto sprístupnenia starých trás. Presné výnimky `/health`, `/ready`, `/mcp` a `/connect/meta` zostávajú v hlavnom Workeri. Subdomény, plánované úlohy, údaje, tajomstvá a platby sa tým nemenia.

Pred prepnutím trasy porovnaj všetky väzby a exporty kandidáta s aktívnou verziou, over chránený chat, anonymné zamietnutie, stav PC a štyri existujúce trasy. Až potom môže `auru.space/*` prevziať `trinity`. Pri probléme najprv vráť iba túto trasu na `trinity-rebuild-portal`; neodstraňuj nijaký Worker ani údaje.

Zostavenie z koreňa repozitára aj z priečinka `Trinity/` používa rovnakú vstupnú bránu. Kontrola v GitHub Actions zastaví vydanie, ak v predvolenom alebo explicitnom profile `production` chýba väzba na chránený portál, je duplicitná alebo ukazuje na tréning. Kontrola repozitára sama nepotvrdzuje stav živej trasy v Cloudflare.

Pre hlavný Worker hľadaj v GitHub Actions beh **Trinity self-deploy** a artefakt `trinity-main-build-<commit>` s kontrolným súčtom. Ten potvrdzuje zostavenie, nie nasadenie. Rozšírené testy zostávajú v **Trinity Extended CI**. Produkčné nasadenia sa naďalej spúšťajú samostatne a postupne po schválení presného commitu.

`/github` je pracovisko vlastníka pre jediný repozitár `uscolective-byte/Trinity-antigravity`. Uloží presný obsah návrhu do oddelenej databázy prostredia. Zápis nastane až po samostatnom potvrdení, ktoré je viazané na účet, UUID, hash a 15-minútovú platnosť. Rozpracované alebo neoverené vykonanie sa neopakuje automaticky.

- **Zadanie:** vyhradené tajomstvo `TRINITY_GITHUB_ISSUES_TOKEN`, prístup len do zvoleného repozitára, Issues write.
- **Draft PR:** iné vyhradené tajomstvo `TRINITY_GITHUB_DRAFT_TOKEN`, prístup len do zvoleného repozitára, Contents write a Pull requests write. Meniť možno iba nový súbor pod `docs/trinity/drafts/` alebo vybraný farebný akcent `Trinity/src/rebuild-theme.mjs`. PR vzniká na novej vetve; main, workflow a Cloudflare sa tým nemenia.
- Poverenie vkladaj iba do chráneného správcu tajomstiev pre produkčný Worker. Tréning môže návrh pripraviť, ale nerobí externý zápis. Do chatu ani do tela zadania nepatrí token, heslo alebo kľúč.
- Filter rozsahu je súčasťou aplikácie, nie náhrada za práva na GitHube. Do budúcna uprednostni vyhradenú inštaláciu GitHub App so samostatnou identitou a krátkodobými tokenmi.
