# 03 · Účty, roly Owner/Admin a bezpečnosť prístupu

> Návrh TRINITY OS. Opisuje aj plánované funkcie. Aktuálne možnosti novej Trinity over v prihlásenom portáli cez `/handbook`. Schválenie tiketu v paneli nespúšťa akciu.

**Vlastník systému:** Ivan Sabo (Basterix)

## 1. Matica oprávnení účtov

| Označenie účtu | Rola | Úroveň prístupu | Povolené akcie |
| :--- | :--- | :--- | :--- |
| `primary-owner` | **Owner (Ring 0)** | Plný prístup (`owner:*`) | Hlavný overovací účet, zmeny konfigurácie, nasadenie, schvaľovanie tiketov, plný prístup k nástrojom a auditom. |
| `admin-one` | **Owner / Admin** | Plný prístup (`owner:*`, `admin:*`) | Plný správcovský prístup do Command Studio, schvaľovanie tiketov, správa služieb a telemetrie. |
| `admin-two` | **Owner / Admin** | Plný prístup (`owner:*`, `admin:*`) | Plný správcovský prístup do Command Studio, schvaľovanie tiketov, správa služieb a telemetrie. |
| `tenant:*` (klienti) | **Client / Tenant** | Obmedzený (`chat`, `plan`) | Práca v rámci pridelených kreditov, bez prístupu k systémovým mutáciám a nastaveniam jadra. |

## 2. Bezpečnostná politika vstupnej brány
- **Sanitizácia hlavičiek:** Vstupný Worker pred preposlaním požiadavky na `CORE_SERVICE` odstráni akékoľvek klientske hlavičky začínajúce na `X-Internal-*`.
- **Dôveryhodná identita:** Interné hlavičky (`X-Internal-Caller-Id`, `X-Internal-Is-Owner`, `X-Internal-Caller-Scopes`) zapisuje výhradne `trinity-gateway` po overení relácie alebo `Bearer` tokenu.
