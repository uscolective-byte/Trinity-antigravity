# 05 · Používateľská príručka pre Command Studio UI

> Návrh TRINITY OS. Opisuje aj plánované funkcie. Aktuálne možnosti novej Trinity over v prihlásenom portáli cez `/handbook`. Schválenie tiketu v paneli nespúšťa akciu.

**Vlastník systému:** Ivan Sabo (Basterix)

## 1. Orientácia v rozhraní
- **Horná navigačná lišta:**
  - Prepínač prostredia medzi **`STAGING · auru.dev`** a **`PRODUKCIA · auru.space`**.
  - Prepínač pohľadov: **Konverzácia**, **Topografia služieb**, **Schvaľovacie tikety** a **Self-Evolve štúdio**.
  - Tlačidlo **Nastavenia** na zadanie `Bearer Token`, cieľového PC uzla (`BASTERIX`) a overenie pripojenia.
- **Spodný príkazový dok (Command Dock):**
  - Výber kognitívneho režimu:
    - **Chat:** konverzácia a analytika.
    - **Logická syntéza:** štruktúrovaný rozklad úlohy a kontrola rizika.
    - **Web prieskum:** vyhľadávanie aktuálnych podkladov s uvedením zdroja.
    - **Self-Evolve:** návrh úpravy kódu alebo konfigurácie (vždy vygeneruje schvaľovací tiket pred zápisom).

## 2. Práca s rozkliknuteľnými kartami
- Pod odpoveďami modelu nájdeš rozkliknuteľné sekcie (**Logický reťazec úvah**, **Návrh zmeny kódu**, **Auditný dôkaz**), ktoré udržiavajú obrazovku prehľadnú a zobrazia detail po kliknutí.
- V pohľade **Topografia služieb** tlačidlo **Overiť endpointy** zavolá živý `/api/bridge/status` a aktualizuje stav každej vrstvy z `NEOVERENÉ` na `OVERENÉ` alebo `VÝPADOK`.
