# Pravidlo dokumentácie 1 + 1

Platí pre všetky udržiavané Markdown dokumenty v repozitári: aktuálna verzia na pôvodnej kanonickej ceste, jedna predchádzajúca záloha v `.documentation/previous/<rovnaká-cesta>`. Záloha slúži iba na obnovu, nie je aktuálnym dokumentom ani súčasťou navigácie portálu. Pri ďalšej zmene sa rovnaká záloha nahradí: tretia verzia sa v aktívnej vetve nevytvára. Staršie znenia ostávajú v Git histórii, ktorú neprepisujeme.

## Postup pri každej zmene
1. V rovnakom commite uprav príslušné dokumenty: stav, konfiguráciu, návod, testy, obmedzenia a presný dôkaz alebo jasné označenie neovereného stavu.
2. Po aktualizácii spusti z koreňa `node scripts/rotate-documentation.mjs --base <SHA-pred-zmenou>`. Uloží presné pôvodné bajty z Git commitu iba pre zmenené existujúce Markdown súbory; nie pre nezmenené, nové, odstránené, archívne alebo inštrukčné súbory. Bez schvaľovania nerozširuje rozsah zmazania.
3. Spusti `node scripts/rotate-documentation.mjs --base <SHA-pred-zmenou> --check` a `npm run docs:check`. Pridaj aktuálnu verziu a zálohu do Git indexu spolu s kódom. Pri PR/push má kontrola porovnávať predchádzajúcu vydanú verziu.
4. Skontroluj odkazy a syntax. Po schválenom deploy over, že aktívny tag je zhodný a že konkrétna funkcia funguje; následne doplň skutočný výsledok do dokumentácie. Nepoužívaj vymyslené dôkazy.

## Čistenie starých duplikátov
Presné duplikáty over hashom a odkazmi. V aktívnej vetve ponechaj kanonický dokument a jedinú predchádzajúcu zálohu, nie viac verzií s náhodnými príponami. Jedinečné technické, právne, auditné a historické záznamy nie sú staré kópie a automaticky sa nemažú. Súbory, ktoré vyžaduje build alebo ktoré majú odkazujúce moduly, sa odstraňujú až po overení spotrebiteľov a náhrady.

Zistenie k main `0a936591`: z 218 sledovaných Markdown súborov bolo 7 dvojíc presných duplikátov, žiadna trojica. Odstránený redundantný historický súbor `Trinity/TRINITY_PROJECT_DOCUMENTATION.md` má identický obsah na kanonickej ceste [docs/TRINITY_PROJECT_DOCUMENTATION.md](../TRINITY_PROJECT_DOCUMENTATION.md) a nemal explicitné referencie v sledovanom zdroji. Právne, auditné, modulové a plánované synchronizačné zrkadlá zostávajú do overenia všetkých spotrebiteľov.

Toto pravidlo nevykonáva automatické vzdialené zmazanie, neprepíše históriu a neobchádza existujúce schvaľovacie brány.
