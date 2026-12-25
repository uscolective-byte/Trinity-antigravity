## Účel zmeny
<!-- Čo sa mení, prečo a na aký modul to vplýva? -->

## NEO Sensei — špecifikácia pred kódom
- Typ: feat / fix / refactor / perf / test / docs
- Vstup, výstup a invarianty:
- Skutočná koreňová príčina (pri fixe):
- Minimálny reverzibilný diff a dotknuté volacie cesty:
- Hraničné / negatívne vstupy, timeout a súbehy:

## Riziká, ochrana dát a rollback
- Riziko: low / medium / high / critical
- Komponent:
- Rollback plán:
- Zmeny schémy D1 / R2 / secrets: áno / nie

## AI Change Policy
- Generované AI: áno / nie
- Ak áno, aktualizuj `.github/ai-change.json` a over schema validáciu.
- `reviewed: true` v JSON **nie je dôkazom ľudského review**; platí iba skutočné schválenie od CODEOWNER v GitHube.

## Definition of Done — zaškrtni len s dôkazom
- [ ] Build úspešný (odkaz na Actions run)
- [ ] Testy úspešné (odkaz na Actions run)
- [ ] Lint úspešný alebo označený ako nezavedený
- [ ] TypeScript kontrola úspešná alebo označená ako nezavedená
- [ ] Security / dependency scan úspešný (odkaz na scan)
- [ ] Izolované predprodukčné PR overenie úspešné (URL/verzia/commit + skutočný výsledok), alebo výslovne N/A; auru.dev iba webové preview
- [ ] Audit receipt vytvorený a dohľadateľný, alebo výslovne N/A
- [ ] CODEOWNER review dokončené v GitHube
- [ ] Revert/rollback postup zdokumentovaný

## Sensei: nezávislé overenie a učenie
- [ ] Žiadne tajomstvá v diff/log/trace; nepridávať kľúč ani @latest. Skontroluj commit diff: `node scripts/neo-sensei-secret-scan.mjs <base-sha> <candidate-sha>` (heuristika, nie dôkaz úplnej absencie).
- [ ] Žiadne hardcoded odpovede na skúšku, žiadny tichý mock fallback.
- [ ] Test izolácie dôveryhodného user_id / autorizácie (alebo zdôvodnené N/A).
- [ ] JERICHO/SMITH nezávislý held-out a negatívny test (nie self-review).
- [ ] MORPHEUS dostal tréningové zadanie bez odpovede a Trinity sama zopakovala skúšku (alebo zdôvodnené N/A).
- Stav dôkazu: VERIFIED_PASS / STRUCTURAL_OK_ONLY / CONCEPT_OR_PROTOTYPE / SIMULATED_TEST_ONLY / UNVERIFIED_CLAIM / FAIL / BLOCKED_MISSING_EVIDENCE
- Root cause, všeobecná oprava, ponaučenie/ADR:
- Held-out receipt a nezávislý reviewer:

## Evidencia
- Commit SHA:
- CI run:
- PR overenie / preview URL:
- Audit receipt:
- Reviewer:
