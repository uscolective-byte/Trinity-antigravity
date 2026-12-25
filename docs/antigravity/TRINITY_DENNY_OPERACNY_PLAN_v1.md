# OPERAČNÝ PLÁN ÚLOH A DENNÝCH KVÓT v1.0 – BASTERIX, 25.12.2026

Tím vyvíja nonstop, Trinity sama trénuje a vykonáva. Jeden kanonický repo uscolective-byte/Trinity-antigravity, vývoj cez dočasné chránené PR, kontrolovaný release na auru.space. auru.dev iba vytvárané/testovacie weby a preview. 0 € navyše. Kvóty sú ciele; nedostatok prístupu alebo bezpečnostný blok sa čestne vykáže, nikdy nedopĺňa vymyslenými položkami.

## Denné piliere (6)

1. **Tréning – MORPHEUS, JERICHO/SMITH:** 10 minút každú hodinu (0 * * * *, 48 lekcií / 4 EDU moduly) a priebežné held-out úlohy. Každá novinka do 24 h dostane zadanie a nezávislý test. Trinity musí sama vykonať pokus; hodnotenie iba podľa run_id, reálneho výstupu, skóre a dôkazu, nie timestampu.
2. **Dokumentácia 1+1 – ORACLE/ANDERSON:** po každej zmene aktualizovať kanonický GitHub dokument, príklady, obmedzenia a znalostný index RAG podľa dostupnosti. Jedna aktuálna + jedna záloha, audit nikdy nemazať. Žiadne tajomstvá. Dôkaz: súbor, commit, stav indexu a kontrola 1+1.
3. **Nástroje – NEO/TANK:** min. 5 nových užitočných denne, bez duplicitného započítania už registrovaných. Schéma, 1–5 realistických príkladov, unit a negatívny test, výučba v Academy, samostatný výber Trinity na novom vstupe + nezávislé overenie. Rozlišovať pridaný / naučený / reálne použiteľný. Existujúcich 5 lokálne overených konektorových skúšok nezapočítať ako 5 nových registrácií bez dôkazu registrácie.
4. **Skilly a vedomosti – MORPHEUS/ORACLE:** min. 5 praktických skill/knowledge aktualizácií denne. Zdroj, dátum, licencia/pôvod podľa potreby, test použitia v reálnej úlohe; nečítať znalosti len ako text. Zastarané odporúčania označiť a nahrádzať kontrolovane.
5. **Konektory – SWITCH/TANK:** denne aspoň jedna užitočná nová integrácia, rozšírenie alebo oprava s retestom. OAuth/OIDC/Cloudflare Secrets, least privilege. Skutočný modelom vybraný nástroj a receipt, sanitizovaná chyba pri 401/403/429/timeoute. Bez falošných úspechov a bez vynútených neodsúhlasených zápisov.
6. **PAMÄŤ – TOP PRIORITA – NEO/TANK + JERICHO/SMITH:** úplná dostupná chronologická história oprávnených konverzácií podľa overeného user_id a conversation_id, D1 alebo DO SQLite. Oddeliť raw history od working memory (fakty, ciele, preferencie, úlohy, rozhodnutia); sumarizácia nenahrádza zdrojový záznam. Pri otázke na starší fakt vyhľadať originál, nie hádať. Izolácia každého používateľa musí byť serverová, nemožno dôverovať user_id z promptu. Ukladať iba oprávnené dáta, minimalizovať tajomstvá, rešpektovať GDPR, retenciu a používateľove právo na vymazanie; bez slepého prepisu existujúcej D1. Test: 10 kôl + nový request/reštart + správny fakt z prvej správy a preferencia zo stredu; druhému používateľovi sa nesmie nič vyzradiť. Dôkaz z perzistentného zápisu/readback, nezávislé overenie a vlastná odpoveď Trinity. Lokálny fixture test ≠ živá pamäť.

## Denný cyklus

Ráno: nočné Academy výsledky, otvorené blokery, stav pamäte. Vývoj: 5 nástrojov, 5 aktualizácií skillov/vedomostí, konektory, pamäť. Dokumentácia: aktualizovať 1+1 a index. Tréning: Trinity dostane nový held-out vstup na všetky novinky. Audit: nezávislá kontrola, append-only receipty, krátky záverečný report s nedokončenými položkami a dôvodom.

## Denný report (šablóna; nie skutočný report)

```json
{
  "date_utc": "<dátum>",
  "environment": "<skutočné prostredie>",
  "training": { "hourly_academy_runs_completed": null, "held_out_tasks_attempted": null, "verified_pass_count": null },
  "documentation": { "files_updated": [], "policy_1plus1_clean": null, "knowledge_index_synced": null },
  "tools_added_today": { "target_min": 5, "added_count": null, "trained_and_tested_count": null, "tool_names": [] },
  "skills_and_knowledge_added_today": { "target_min": 5, "added_count": null, "verified_in_task_count": null },
  "connectors_updated_today": { "added_or_fixed": [], "live_tested_no_secrets": null },
  "memory_upgrade": { "full_history_persisted": null, "ten_turn_recall_test": "UNVERIFIED_CLAIM", "user_id_isolation_verified": null },
  "blockers_for_basterix": []
}
```

Null = neoverené/nezmerané, 0 = skutočne overené nulové číslo. True iba s dôkazom; nikdy automaticky. Po každodennom overení doplniť skutočné receipty, zobraziť zvlášť lokálne a živé výsledky.
