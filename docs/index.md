# TRINITY OS — Oficiálna dokumentácia systému

> Návrh TRINITY OS. Opisuje aj plánované funkcie. Aktuálne možnosti novej Trinity over v prihlásenom portáli cez `/handbook`. Schválenie tiketu v paneli nespúšťa akciu.

**Tvorca, zakladateľ a výlučný vlastník (Ring 0 · Root Authority):** Ivan Sabo (Basterix)
**Overovací a správcovské účty (Owner / Admin):** `primary-owner`, `admin-one`, `admin-two`
**Prostredia:** `https://auru.space` (chránený vývoj a riadenie) · `https://auru.dev` (vytvárané weby na schválených trasách). Technické označenia production/staging nie sú zárukou funkčnosti. [Aktuálny stav](../README.md).

---

## Obsah dokumentácie

1. [01 · Architektúra a jednosmerný tok (DAG)](./01-architektura-a-dag.md)
2. [02 · Katalóg Cloudflare Workerov a väzieb (Bindings)](./02-katalog-workerov-a-vazieb.md)
3. [03 · Účty, roly Owner/Admin a bezpečnosť prístupu](./03-ucty-roly-a-pristupy.md)
4. [04 · Pravdivosť systému a schvaľovacie tikety](./04-pravdivost-a-tikety.md)
5. [05 · Používateľská príručka pre Command Studio UI](./05-pouzivatelska-prirucka.md)
6. [06 · Prevádzka lokálneho PC mosta (pc-daemon)](./06-prevadzka-pc-mosta.md)
7. [07 · Postup nasadenia a riešenie chýb](./07-nasadenie-a-obnova.md)
8. [08 · Licencie, vlastnícke práva a GDPR podklady](./08-pravne-podklady-a-licencie.md)

---

## Základné zásady prevádzky
- **Jednosmerná hierarchia (DAG):** Žiadna podriadená služba nevolá späť vstupný Worker.
- **Pravdivý stav:** Služby sa označujú ako overené až po reálnej odpovedi s časovou pečiatkou `verifiedAt`.
- **Schválené ≠ Vykonané:** Každá mutujúca operácia vyžaduje platný tiket (`approvalId` + `SHA-256 argsHash`) a samostatné potvrdenie vykonania od cieľovej služby.

## Pôvodný technický manuál

# Trinity Omni-Core — technický manuál

**Dokumentačná revízia:** v11.3
**Checkout:** codex/omni-core-improvements-20261110

Manuál rozlišuje implementované, čiastočné a navrhované funkcie. Dokumentácia nie je dôkazom, že cieľová schopnosť beží v produkcii.

## Navigácia
- [TRINITY • sprievodca systémom](trinity/index.md)
- [Architektúra](architecture/overview.md)
- [Zod a kontrakty nástrojov](architecture/tool-contracts.md)
- [Fleet Registry — 47 Workerov](architecture/fleet-registry.md)
- [Vyhľadávateľná matica 47 Workerov](registry/fleet-workers.md)
- [Service Binding inventár](registry/service-bindings.json)
- [Sovereign Ledger a MMR](ledger/mmr-audit.md)
- [Lokálny most](bridge/protocol.md)
- [Build, backup a migrácie](runbooks/deploy-and-migrate.md)
- [Ring 0 a rotácia kľúčov](runbooks/ring0-key-rotation.md)
- [AST self-healing](runbooks/self-healing.md)
- [Katalóg 500 vylepšení / 75 pilierov](registry/catalogue-status.md)
- [Úplný katalóg IMP-001 až IMP-500 a P-01 až P-75](registry/KATALOG-500-VYLEPSENI-TRINITY-OMNI-CORE.md)

## Primárne zdroje
- Dokumentacia/KATALOG-500-VYLEPSENI-TRINITY-OMNI-CORE.md
- Trinity/src/omni-core-500-registry.js a Trinity/src/fleet-clusters.js
- packages/contracts/src/tap.js, receipt.js a packages/contracts/schema/
- packages/crypto-core/src/proof-of-execution.js a merkle-mountain-range.js
- services/trinity-treasury/src/index.js
- Local-Gateway/src/server.mjs, trinity-auth-core.mjs a desktop.mjs
- wrangler.jsonc

## Hranice dôvery
Dokumentácia nenahrádza runtime validáciu. Záznam v registri nie je dôkaz nasadenia ani zdravia Workeru. HTTP 200 a exitCode 0 samy osebe nepotvrdzujú správnosť výsledku. Produkčné migrácie, rotácie a deploye vyžadujú samostatné schválenie.
