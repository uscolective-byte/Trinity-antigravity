# 02 · Katalóg Cloudflare Workerov a väzieb (Bindings)

> Návrh TRINITY OS. Opisuje aj plánované funkcie. Aktuálne možnosti novej Trinity over v prihlásenom portáli cez `/handbook`. Schválenie tiketu v paneli nespúšťa akciu.

**Vlastník systému:** Ivan Sabo (Basterix)

## 1. Hlavné väzby (`Service Bindings`, `KV`, `D1`)

| Názov väzby | Typ | Cieľová služba / Zdroj | Účel a zodpovednosť |
| :--- | :--- | :--- | :--- |
| `CORE_SERVICE` | Service Binding | `trinity-core` | Jediný vstup z `trinity-gateway` do orchestračného jadra. |
| `AI_SERVICE` | Service Binding | `trinity-ai` | Smerovanie modelov, logická syntéza, Plánovač + Kritik. |
| `BRIDGE_SERVICE` | Service Binding | `trinity-bridge` | Správa schvaľovacích tiketov, Kalmanov stav PC uzla a HMAC podpis. |
| `BILLING_SERVICE` | Service Binding | `trinity-billing` | Kontrola kvót, rezervácia a zúčtovanie kreditov v D1. |
| `HUSTLE_SERVICE` | Service Binding | `trinity-hustle` | Generovanie návrhov ponúk bez odosielania správ a bez platieb. |
| `PC_STATE` | KV Namespace | `PC_STATE` (staging / prod) | Stav lokálneho uzla (`BASTERIX`), čakajúce a potvrdené tikety. |
| `DB` | D1 Database | `trinity-staging-db` / `trinity-commerce-db` | Záznamy relácií, auditné stopy (`traceId`) a účtovné dáta. |
| `ASSETS` | Static Assets | `./dist/ui` | Statické súbory používateľského rozhrania Command Studio. |

## 2. Pravidlá konfigurácie
1. **Žiadne spätné väzby:** Žiadny Worker vo Vrstve 2 alebo 3 nesmie mať definovaný binding na `trinity` ani `trinity-gateway`.
2. **Platobná poistka:** Premenná `PAYMENTS_ENABLED` zostáva nastavená na `"false"`, kým vlastník nepotvrdí príjemcov otvorených transakcií.
3. **Plánovače (`trinity-cron`):** Produkčný plánovač expirácií používa výhradne produkčnú databázu `DB` a nikdy nie staging databázu z `auru.dev`.
