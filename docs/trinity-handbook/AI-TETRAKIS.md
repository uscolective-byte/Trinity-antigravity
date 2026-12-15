# AI transparentnosť a Tetrakis
*Zakladateľ a vlastník Trinity: Ivan Sabo (Basterix).*

## AI: čo má vidieť používateľ
Pri prvom kontakte zobraz jasné označenie, napr.: **„Komunikuješ s AI asistentom Trinity. Výstupy môžu byť nepresné. Pri dôležitej úlohe si over zdroj aj výsledok vykonania.“** Zapisuj, ktorý systém/poskytovateľ a verzia spracovali test, aké operácie vyžadujú človeka a ako môže používateľ hlásiť chyby. Čl. 50 AI Act posudzuj podľa roly a funkcie vrátane prípadných povinností označenia generovaných médií; jeden banner nepokrýva všetky povinnosti. Veď register modelov, účelov, ľudského dohľadu a školenia. Samostatne vyhodnoť rizikové prípady použitia, CRA, DSA a prístupnosť podľa typu produktu a distribúcie; nič z toho neoznač automaticky za splnené ani povinné.
Zdroj: [AI Act, čl. 50](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50).

## Tetrakis (TTK): produktový plán, nie ponuka na kúpu
- [Zdroj kontraktu](https://github.com/uscolective-byte/Trinity-antigravity/blob/886b1e415a43a80078c85f3b57d328e2fc1c0e52/contracts/tetrakis/TetrakisToken.sol) v preskúmanej verzii uvádza ERC‑20, jednorazovú emisiu 1 mld. TTK s 18 desatinnými miestami a pevné alokácie 1 mil. zakladateľskej peňaženke a 999 mil. pokladnici. Ide o zistenie v kóde, nie potvrdenie adresy kontraktu, kontroly peňaženky, nasadenia ani schválenej tokenomiky.
- **Vydanie:** urči právny subjekt, účel a práva držiteľa, sieť/chain ID, audit kódu a peňaženiek, evidentnú kontrolu pokladnice, inventár rizík, testnet a overenie bytecode pred samostatným rozhodnutím o mainnete. Pevné adresy a nevratnosť sú blokery, kým ich vlastník bezpečne neoverí.
- **Rozdávanie:** najprv posúdiť, či ide o odmenu, airdrop alebo inú distribúciu; podmienky oprávnenosti, pravidlá konfliktu záujmov, ochrana proti duplicitám; neposielaj bez povolenia. Bezplatnosť sama o sebe nepreukazuje právnu výnimku.
- **Predaj alebo prijatie na obchodovanie:** právne roztrieď token podľa MiCA alebo iných pravidiel, posúď znaky finančného nástroja a rozsah povinností pred ponukou; ak sa uplatňuje, priprav oznámenie/bielu knihu, pravidlá komunikácie, spotrebiteľské a daňové podklady, riziká a podmienky distribúcie. Pri custody či sprostredkovaní osobitne prever licenčný režim a AML. Ak je status nejasný, nespúšťať predaj, reklamu, listing ani likviditu.
- **TTK ≠ USDC na Base.** Nasadenie kontraktu a inkaso za služby sú dva rôzne toky; prepnutie platieb nesmie meniť existujúce žiadosti ani historických príjemcov. Tento commit nič nevydáva, nepredáva, nekupuje ani neprevádza.

Zdroj: [MiCA, nariadenie (EÚ) 2023/1114](https://eur-lex.europa.eu/eli/reg/2023/1114/oj). Pred reálnym vydaním alebo ponukou vyžiadať právne posúdenie konkrétneho modelu.

