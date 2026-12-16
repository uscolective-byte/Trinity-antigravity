# 01 · Architektúra a jednosmerný tok (DAG)

> Návrh TRINITY OS. Opisuje aj plánované funkcie. Aktuálne možnosti novej Trinity over v prihlásenom portáli cez `/handbook`. Schválenie tiketu v paneli nespúšťa akciu.

**Vlastník systému:** Ivan Sabo (Basterix)

## 1. Jednosmerná hierarchia vrstiev
TRINITY OS je navrhnutý ako orientovaný acyklický graf (DAG). Každá vrstva komunikuje výhradne so službami nižšej vrstvy cez interné `Service Bindings`, čím sa eliminujú obojsmerné slučky (`trinity <-> trinity-core`).

```text
[Prehliadač: Command Studio UI (auru.dev / auru.space)]
        │  HTTPS + overená session / Bearer token
        ▼
[Vrstva 1: Vstupná brána — trinity-gateway]
        │  • servíruje UI (ASSETS) a /api/* trasy
        │  • zahadzuje klientske hlavičky X-Internal-*
        │  • overí identitu (Ring 0 / Owner / Admin / Tenant)
        ▼
[Vrstva 2: Orchestrátor — trinity-core]
        │  • overí väzby cez assertBindings()
        │  • riadi stavový automat a limit max. 2 samoopráv
        │  • oddeľuje text modelu od overených výsledkov
        ├─► [Vrstva 3A: trinity-ai]      (AI router, Plánovač + nezávislý Kritik)
        ├─► [Vrstva 3B: trinity-bridge]  (Kalmanov stav uzla, tikety, exekúcia)
        ├─► [Vrstva 3C: trinity-billing] (D1 kvóty, rezervácia a zúčtovanie kreditov)
        └─► [Vrstva 3D: trinity-hustle]  (návrhy ponúk bez automatického odoslania/platieb)
```

## 2. Oddelenie prostredí (staging vs. production)
Staging (auru.dev): Slúži na vývoj, tréning a overovanie zmien. Používa vlastné staging D1 a KV úložisko, aby testovanie neovplyvnilo živé dáta.

Production (auru.space): Ostrá prevádzka. Prijíma zmeny až po úspešnom overení na auru.dev.
