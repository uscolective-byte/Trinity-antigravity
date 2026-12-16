# Architektúra a prístup

## Lokálna vetva s bránou

V revízii `69addb9` smeruje hlavný súbor v `Trinity/wrangler.jsonc` na `src/gateway/index.js`. Pre nové trasy platí tento tok.

```text
Client -> Gateway -> Core -> AI
                          -> Ticket Bridge -> PC
                                           -> D1
```

Brána odstráni klientské hlavičky `X-Internal-*`. Pri chránených trasách overí pôvod požiadavky, reláciu a rolu vlastníka. Do Core odošle vlastné údaje o identite a rozsahu oprávnení. Ostatné trasy spracuje pôvodný router.

Core kontroluje dostupnosť väzieb cez `assertBindings()`. Chýbajúca povinná väzba vedie k HTTP 503. Samotná existencia metódy `fetch` nepotvrdzuje zdravie cieľovej služby.

## Prevádzkový panel

Na vetve `main` v revízii [9379429](https://github.com/uscolective-byte/Trinity-antigravity/tree/9379429/Trinity) je vstupom panelu `src/index.rebuild.js`. Panel overuje identitu cez Cloudflare Access. Tréning a produkcia majú oddelené publikum Access a samostatné úložiská D1.

Pred integráciou porovnaj `main`, `routes` a databázové väzby v cieľovej konfigurácii Wrangler. Panel zapisuje rozhodnutia o tiketoch. Priame vykonanie akcie cez PC most do tejto verzie panelu nepatrí.
