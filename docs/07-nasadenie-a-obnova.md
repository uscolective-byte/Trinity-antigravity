# 07 · Postup nasadenia a riešenie chýb

> Návrh TRINITY OS. Opisuje aj plánované funkcie. Aktuálne možnosti novej Trinity over v prihlásenom portáli cez `/handbook`. Schválenie tiketu v paneli nespúšťa akciu.

**Vlastník systému:** Ivan Sabo (Basterix)

## 1. Postup nasadenia (`auru.dev` -> `auru.space`)
Z koreňa repozitára spusti lokálne kontroly novej Trinity.

~~~bash
npm ci --prefix packages/trinity-v2 --ignore-scripts
npm ci --prefix Trinity --ignore-scripts
node Trinity/scripts/secrets-store-doctor.mjs
bash scripts/check-trinity-cloud.sh
~~~

Kontrola vytvorí skúšobné balíky bez nasadenia. Tréning používa `Trinity/wrangler.rebuild-stage.jsonc` a cestu `auru.dev/trinity-rebuild/`. Produkcia používa `Trinity/wrangler.rebuild-portal.jsonc` a `auru.space`. Pred zmenou zaznamenaj existujúcu verziu a over izoláciu Access a D1.

Po nasadení tréningu over prihlásenie, zamietnutie cudzej identity, odpoveď chatu, čerstvosť stavu PC a oddelenie rozhodnutia od vykonania. Pri chybe ponechaj produkciu bez zmeny. Pri regresii obnov predchádzajúcu verziu dotknutého Workera a zopakuj kontroly. Obnova Workera nevracia zmeny v D1.

## 2. Navrhované diagnostické stavy

NEOVERENÉ v topografii služieb: V relácii ešte neprebehla kontrola /api/bridge/status. Klikni na Overiť endpointy.

DEPENDENCY_UNAVAILABLE: Niektorý Worker nemá nakonfigurovaný príslušný Service Binding v wrangler.jsonc.

DEFERRED_UNSTABLE: Stabilita lokálneho PC uzla klesla pod bezpečnú hranicu; mutujúca akcia bola automaticky odložená.
