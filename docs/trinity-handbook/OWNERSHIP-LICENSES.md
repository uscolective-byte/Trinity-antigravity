# Autorstvo, vlastníctvo a licencie
**Ivan Sabo (Basterix) je iniciátor, tvorca pôvodného konceptu, zakladateľ a vlastník projektu Trinity.**

Zakladateľské označenie nemení licencie ani vlastnícke či autorské práva tretích osôb. Funkcia vlastníka projektu nie je automatickým dôkazom výlučných práv ku každému súboru, názvu, modelu alebo príspevku. Nevyhlasovať registráciu značky. Práva ku kódu, značke a doméne evidovať oddelene.

| Artefakt v base `886b1e4` | Zistenie | Akcia |
|---|---|---|
| `README.md` a `docs/legal/OWNERSHIP.md` | Oba už menujú Ivana Saba; druhý obsahuje príliš široké tvrdenie o výlučných právach. | Viditeľné označenie rozšíriť a zúžiť tvrdenie na projekt a preukázané práva. |
| Koreňový `LICENSE` | MIT; notice uvádza Ivana Saba (Basterix31) a US Colective. | Zachovať úplný text aj držiteľov z existujúcej licencie. |
| `contracts/tetrakis/LICENSE` a `TetrakisToken.sol` | MIT, samostatný notice a SPDX; import OpenZeppelin. | Zachovať notice a dohľadať licenciu presnej verzie distribúcie. |
| `Trinity/package.json` | MIT a autor Ivan Sabo; `private:true` je nastavenie npm, nie náhrada licencie. | Bez prelicencovania. |
| Závislosti, assety, vložený kód, binárny balík, šablóny | Lockfile inventár je kandidát, nie kompletné licenčné stanovisko. | Over upstream text, notice, zdroj, verziu, použitie a spôsob distribúcie. Označ neoverené; pred distribúciou vyrieš konflikty. |
| AI modely, SaaS a konektory | Ich podmienky nie sú MIT licencované podmienkami Trinity. | Eviduj komerčné použitie, redistribúciu, povinnosti označenia, obmedzenia dát a platné zmluvy. |

## Kontrola pred vydaním
- Rozlíš závislosť načítanú iba počas vývoja od tej, ktorá sa distribuuje. Pokry priame, tranzitívne aj vendorizované položky, písma, logá, obrázky, archívne šablóny a kontrakty.
- Vytvor finálny SBOM pre konkrétny artefakt, pripoj schválené `THIRD_PARTY_NOTICES` a povinné úplné licenčné texty. Záznam: súbor/komponent, verzia, licencia, copyright, použitie, povinnosť, dôkaz, vlastník úlohy.
- Ak chce vlastník komerčnú licenciu alebo zmenu licencie, skontrolovať históriu, oprávnenia a zmluvy s prispievateľmi. Nevydávať nový právny nárok spätne pre kópie, ktoré už dostali platnú MIT licenciu.
- Pravidlá pre príspevky: podpis pod vlastným účtom, zdroj a práva k príspevku, bez tajomstiev; prípadný DCO/CLA až po samostatnom rozhodnutí.

Zdroj: [Autorský zákon 185/2015 Z. z.](https://www.slov-lex.sk/ezbierky/pravne-predpisy/SK/ZZ/2015/185/) a licenčné súbory kanonického repozitára.


## Výsledok strojového inventára

- 32 npm lockfiles; 2844 výskytov balíkov, z toho 930 v archíve; 2 bez licencie uvedenej v lockfile. Opakovanie naprieč projektmi je zámerné. Nejde o počet unikátnych licencií.
- 0 lockfiles bez podporovanej mapy balíkov. Inventár nepokrýva automaticky Python, vložené súbory, obrazy, assety, provider terms ani výsledný stav distribúcie. CSV samotné nie je SBOM ani licenčné schválenie.
