# Trinity Academy · sedemdňový tréning (historický rozvrh)

> Ukončený na pokyn vlastníka 23.12.2026. Nerozbiehať znovu automaticky. Aktuálny smer: [Coding School](coding-school.md) a praktický vývoj.

Každý deň obsahuje štyri šesťhodinové bloky. Každé dve hodiny odovzdaj
samostatný výsledok. Prvý výstup obsahuje hypotézu a rešerš, druhý
reprodukovateľnú skúšku, tretí nezávislú kontrolu a opravu.
Skupiny z [rozpisu rolí](academy-48.md) sa striedajú po ôsmich blokoch.
Rola je pohľad na úlohu. Prítomnosť konkrétneho agenta treba doložiť.

| Deň | Blok A | Blok B | Blok C | Blok D |
|---|---|---|---|---|
| 1 | Hodnotenie AI | Kód a testy | Riadenie systémov | Inovácie |
| 2 | Logické úlohy | Pravdepodobnosť | Interferencia | Princíp fúzie |
| 3 | Hĺbková psychológia | Vedomie a metakognícia | Rozhodovanie | Komunikácia SK/EN |
| 4 | Metafyzika | Duchovné tradície | Mágia a symbolika | Osobná skúsenosť a dôkaz |
| 5 | Simulácia robota | Spätná väzba | Bezpečné zastavenie | Meranie zmien AI |
| 6 | Biomedicínske štatistiky | Bioorganická chémia | Etika a súkromie | Ekonomika inovácií |
| 7 | Rešerš | Medziodborový prototyp | Skúška na nových dátach | Záverečný prehľad |

## Cvičenie v chate

Zoznam otvoríš cez `/academy lab`. Zadaj `/academy lab control`, vypočítaj
prvé dva kroky a zadaj napríklad `/academy lab control A`. Systém vysvetlí
odpoveď a uvedie zdroj. Body za voľbu nevypovedajú o zvládnutí celej témy.

## Návrh na overenie

Môže pri výbere náročnosti úloh pomôcť spätná väzba z robotiky?
Na syntetickej postupnosti výsledkov porovnaj okamžité prepínanie s plánom, ktorý
zmení náročnosť až po dvoch zhodných signáloch. Zmeraj počet zbytočných
prepnutí a čas reakcie na trvalú zmenu. Cieľom je aspoň o štvrtinu menej
prepnutí s oneskorením najviac o jednu úlohu. Ak podmienka neplatí,
návrh odmietni. Výsledok simulácie nedokazuje účinok na učenie ľudí.
Pred tvrdením o novosti porovnaj návrh s existujúcimi adaptívnymi systémami.

V každom reporte odlíš meranie, interpretáciu a neoverené tvrdenia.
Pri symbolike rešpektuj osobný význam a prever alternatívne vysvetlenia.
Pri zmene systému stanov ochranné limity a spôsob návratu. Tréningové
úlohy nepovoľujú úpravy produkcie.

## Odovzdanie cez Python CLI

Z koreňa repozitára spusti v Pythone 3.10+ so systémovými časovými pásmami:

```sh
python3 scripts/academy.py --report 1
python3 scripts/academy.py --plan
python3 scripts/academy.py --benchmark
python3 -B scripts/test_academy.py
```

Prvé dva príkazy zostavia plán z tabuliek. Stav planned nepotvrdzuje vykonanie.
Pri odovzdaní zapíš číslo reportu, verziu kódu, vstupy, meranie, nevyriešenú
chybu a ďalší krok. Príjemca najprv skontroluje posledný doložený výstup.

Skúška používa 16 umelých signálov so zmenou po ôsmom kroku a jednou
chybou v každej polovici. Okrem limitov prepínania a oneskorenia vyžaduje,
aby sa nezvýšil celkový počet nesprávnych stavov. Zo 64 kombinácií ich
57 uspelo a 7 zlyhalo. V siedmich neúspešných prípadoch výsledok meškal
tri kroky. Preto pravidlo nemožno plošne odporučiť. Ďalšia skúška má použiť
iné dĺžky úsekov a zhluky chýb bez ladenia na pôvodných výsledkoch.
