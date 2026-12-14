# Archív Trinity

`cloudflare-exports/` obsahuje šesť pôvodných surových multipart exportov Cloudflare.
Tieto súbory nie sú spustiteľný JavaScript a nie sú vstupom aktívneho buildu.
Obsah je zachovaný bez zmeny; prípona `.multipart.txt` zabraňuje zámene s modulmi.

Aktívny Worker: `Trinity/src/index.js`, konfigurácia `Trinity/wrangler.jsonc`.
Koreňové `src/` sú kompatibilné odkazy na kanonický zdroj. Nie sú to staré kópie.
`Trinity/src/v4/` obsahuje používané moduly; názov verzie nie je dôvod na vymazanie.

The duplicate migration was removed from the current tree. The canonical file is
`Trinity/migrations/0033_copilot_audit.sql`; the old copy is still in Git history.
