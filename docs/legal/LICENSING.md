# LICENČNÝ RÁMEC TRINITY (MIT OPEN-CORE & TRINITY-COMMERCIAL-2.0)

**Verzia:** `TRINITY-COMMERCIAL-2.0` (`2026.12`)  
**Dátum aktualizácie:** 15. decembra 2026  
**Nositeľ autorských práv (Copyright Holder & Licensor):** **Ivan Sabo (Basterix / Basterix31) — Underground Street Colective (US Colective), Slovenská republika, EÚ**  
**Živá webová verzia:** `https://auru.space/license`

---

## 1. Duálny licenčný model

1. **Verejný repozitár — MIT Licencia ([LICENSE](../../LICENSE)):**
   - Zdrojové súbory zverejnené v repozitári `uscolective-byte/Trinity-antigravity` podliehajú licencii MIT (`Copyright (c) 2026 Ivan Sabo (alias Basterix / Basterix31) & Underground Street Colective`).
   - Pri šírení alebo úpravách musí byť zachované oznámenie o autorských právach Ivana Saba a text licencie MIT.
2. **Hostovaná platforma & komerčné licencie — `TRINITY-COMMERCIAL-2.0`:**
   - Prevádzka produkčnej služby na `auru.space`, vydávanie licenčných grantov (`trn_lic_*`), API kľúčov (`trn_live_*`), kvót a ochrana značky **TRINITY / aurU / Tetrakis** sa riadia komerčnou licenciou vlastníka.

---

## 2. Licenčné úrovne (License Tiers)

| Úroveň (`tier`) | Označenie | Limit RPM | Denný limit | Komerčné práva k výstupom |
| --- | --- | ---: | ---: | --- |
| `free_sandbox` | `EVALUATION` | 15 req/min | 250 / deň | Nie (len testovanie) |
| `pro_studio` | `COMMERCIAL PRO` | 60 req/min | 5 000 / deň | Áno |
| `enterprise_sovereign` | `ENTERPRISE SLA` | 300 req/min | 100 000 / deň | Áno |
| `owner_root` | `ROOT SOVEREIGN` | 600 req/min | 1 000 000 / deň | Áno (výlučný vlastník **Ivan Sabo**) |

---

## 3. Závislosti tretích strán

Všetky knižnice tretích strán (napr. Cloudflare Workers SDK, Next.js, React, Zod, `@noble/*`, `@modelcontextprotocol/sdk`, Ethers) ostávajú licencované pod svojimi pôvodnými open-source licenciami.
