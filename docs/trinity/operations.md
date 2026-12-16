# Prevádzka a koordinácia

## Kontrola dostupnosti

Na doméne, kde má byť nasadená brána, skontroluj najprv HTTP kód bez automatického nasledovania presmerovaní. Príklad pre vývojovú doménu nevypisuje telo ani prihlasovacie údaje.

```bash
curl --silent --show-error --max-time 10 --output /dev/null \
  --write-out '%{http_code} %{content_type}\\n' https://auru.dev/api/bridge/status
```

| Pozorovanie | Ďalší krok |
| --- | --- |
| 302 na prihlásenie | Dokonči prihlásenie cez Access. Výsledok aplikačnej autorizácie zatiaľ nepoznáš. |
| 401 alebo 403 | Over, ktorá vrstva odpovedala. Skontroluj platnosť relácie, rolu a pôvod požiadavky. |
| 409 pri tikete | Porovnaj uložený stav, identifikátor a hash s pôvodným tiketom. |
| 503 | Rozlíš chýbajúcu väzbu od nedostupného PC podľa tela odpovede a aplikačného záznamu. |
| 200 | Over typ obsahu a význam polí. Pri stave mosta skontroluj aj čas overenia. |

## Odovzdanie práce

V [koordinačnom vlákne #74](https://github.com/uscolective-byte/Trinity-antigravity/issues/74) uveď revíziu, zmenené cesty, cieľové prostredie a výsledky kontrol. Pri nasadení doplň verziu Workera a výsledok živej kontroly. Vynechaj poverenia, súkromné denníky a údaje používateľov.

Pred spojením vetiev si potvrď, či cieľ používa [prevádzkový panel alebo bránu](architecture.md). Pri nejasnom výsledku vykonania postupuj podľa [kontroly tiketu](tickets.md).
