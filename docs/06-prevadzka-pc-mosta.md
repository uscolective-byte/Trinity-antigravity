# 06 · Prevádzka lokálneho PC mosta (pc-daemon)

> Návrh TRINITY OS. Opisuje aj plánované funkcie. Aktuálne možnosti novej Trinity over v prihlásenom portáli cez `/handbook`. Schválenie tiketu v paneli nespúšťa akciu.

**Vlastník systému:** Ivan Sabo (Basterix)

## 1. Architektúra lokálneho uzla (`BASTERIX`)
- Lokálny proces `pc-daemon.ts` beží na pracovnej stanici Windows a viaže sa na lokálne rozhranie `127.0.0.1` na porte `8791` (so záložným prepnutím na `8792`, ak je primárny port obsadený).
- Stav uzla sa periodicky zapisuje do `PC_STATE` vrátane odhadu stability (Kalmanov filter).

## 2. Bezpečnostné overenie na uzle
1. Daemon prijíma iba požiadavky podpísané zdieľaným HMAC kľúčom.
2. Pred vykonaním akejkoľvek mutujúcej akcie prepočíta `SHA-256` odtlačok prijatých argumentov a overí jeho zhodu s `argsHash` v schválenom tikete.
3. Po vykonaní odošle späť štruktúrovaný dôkaz (`exitCode`, výstup, čas `verifiedAt`).
