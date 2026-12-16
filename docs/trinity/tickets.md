# Tikety a PC most

Nasledujúce rozhranie patrí lokálnej bráne z revízie `69addb9`. Dostupnosť na verejnej doméne treba overiť samostatne.

| Metóda a cesta | Čo sa stane |
| --- | --- |
| `POST /api/bridge/create` | Uloží akciu a argumenty do D1. Vráti `approvalId`, `argsHash` a stav `pending`. |
| `POST /api/bridge/approve` | Prijme obe hodnoty a `decision` s hodnotou `approved` alebo `rejected`. |
| `POST /api/bridge/execute` | Atómovo zmení schválený tiket na `executing` a odošle uložený obsah na PC. |
| `GET /api/bridge/status` | Overí čerstvosť odpovede mosta. Vráti `VERIFIED` alebo `UNAVAILABLE`. |

## Ako čítať výsledok

Hash je SHA-256 z UTF-8 reprezentácie `JSON.stringify({action, args})`. Pri chýbajúcich argumentoch používa most prázdny objekt. Uchovaj pôvodný hash z vytvorenia tiketu. Zmena poradia kľúčov môže zmeniť výsledok.

Pri vykonaní musí PC potvrdiť rovnaký identifikátor a hash. Most potom samostatne načíta záznam cez `GET /api/bridge/receipts/{receiptId}`. Kontroluje zhodu identifikátorov, príznak `postconditionVerified` a čas `verifiedAt` starý najviac 30 sekúnd. Pred odpoveďou `VERIFIED_SUCCESS` uloží výsledok do D1.

**Pri stave `UNVERIFIED` alebo zaseknutom `executing` neopakuj akciu naslepo.** PC už mohlo zmenu vykonať. Podľa identifikátora tiketu skontroluj záznam PC, skutočný stav cieľa a zápis D1. Stav dostupnosti mosta sám osebe nepreukazuje výsledok konkrétnej akcie.
