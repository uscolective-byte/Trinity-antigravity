# 04 · Pravdivosť systému a schvaľovacie tikety

> Návrh TRINITY OS. Opisuje aj plánované funkcie. Aktuálne možnosti novej Trinity over v prihlásenom portáli cez `/handbook`. Schválenie tiketu v paneli nespúšťa akciu.

**Vlastník systému:** Ivan Sabo (Basterix)

## 1. Tri prísne oddelené stavy
1. **Text modelu (`GENERATED_THOUGHT`):** Odpoveď jazykového modelu v chate. Označuje návrh alebo úvahu, nikdy nie vykonanú zmenu na PC ani v cloude.
2. **Rozhodnutie o tikete (`TIKET: APPROVED` / `REJECTED`):** Potvrdenie vôle vlastníka pri mutujúcej operácii (`fs_write`, `shell_exec`, `web_form_submit`, `deploy_patch`).
3. **Potvrdenie vykonania (`VYKONANIE POTVRDENÉ` / `NEPOTVRDENÉ` / `NEPREBEHLO`):** Overený výstup priamo zo služby alebo lokálneho uzla s časovou pečiatkou `verifiedAt`.

## 2. Životný cyklus schvaľovacieho tiketu
1. Jadro alebo Kritik navrhne mutujúcu akciu a vypočíta kanonický `SHA-256 argsHash` z jej argumentov.
2. `trinity-bridge` vytvorí tiket v stave `pending` s obmedzenou platnosťou (`TTL`) a vráti `AWAITING_APPROVAL`.
3. Vlastník (`primary-owner`, `admin-one` alebo `admin-two`) tiket schváli alebo zamietne v UI.
4. **Pravidlo „Schválené ≠ Vykonané“:** Schválenie prepne tiket na `approved`. Samotný príkaz sa spustí až po overení zhody `approvalId`, `argsHash` a HMAC podpisu na cieľovom uzle.
