# Trinity PC Bridge v3 (`trinity-pc-bridge-v3`)

HMAC-SHA-256 podpísaný heartbeat most pre Cloudflare Workers + SQLite Durable Object (`BridgeState`) s atomickou ochranou proti replay útokom, non-starving alarm čistením, podporou Cloudflare Secrets Store (`.get()`), zero-downtime dual-key rotáciou a Cloudflare Access hlavičkami.

## 1. Overenie testov

```bash
node --test protocol.test.mjs
```

## 2. Nasadenie Workera

### Možnosť A — Worker Secret (najrýchlejšie)
```bash
npx wrangler secret put BRIDGE_KEY
npx wrangler deploy
```

### Možnosť B — Cloudflare Account Secrets Store (`5ba06ba934c343fa8c0dc5454ce67038`)
1. Vytvor tajomstvo s `workers` scope (bez `--value` v histórii shellu):
   ```bash
   npx wrangler secrets-store secret create \
     --store-id 5ba06ba934c343fa8c0dc5454ce67038 \
     --name TRINITY_BRIDGE_KEY \
     --scopes workers \
     --remote
   ```
2. Odkomentuj blok `[[secrets_store_secrets]]` v `wrangler.toml` a spusti `npx wrangler deploy`.

## 3. Zero-Downtime rotácia `BRIDGE_KEY`

`worker.mjs` overuje kľúče v poradí `BRIDGE_KEY` → `BRIDGE_KEY_NEXT` → `BRIDGE_KEY_PREVIOUS` (plain string aj Secrets Store `.get()`):
1. Ulož pôvodný kľúč ako `BRIDGE_KEY_PREVIOUS` (`npx wrangler secret put BRIDGE_KEY_PREVIOUS`) a nastav nový kľúč do `BRIDGE_KEY`.
2. Nasadz `npx wrangler deploy` — aktívne PC s pôvodným kľúčom budú bez výpadku pokračovať.
3. Aktualizuj `TRINITY_BRIDGE_KEY` na PC, over jednorazovým testom `node client.mjs --once` (`HEARTBEAT_ACKNOWLEDGED`) a reštartuj klienta.
4. Po 120 sekundách odstráň starý kľúč: `npx wrangler secret delete BRIDGE_KEY_PREVIOUS`.

## 4. Spustenie klienta (Windows / Linux)

Jednorazové overenie:
```bash
TRINITY_BRIDGE_URL="https://<your-bridge-host>/v3/bridge" \
TRINITY_BRIDGE_KEY="<32+ char key>" \
TRINITY_DEVICE_ID="pc-1" \
node client.mjs --once
```

Ak je endpoint za Cloudflare Access, zadaj **oba** parametre spolu:
- `CLOUDFLARE_ACCESS_CLIENT_ID`
- `CLOUDFLARE_ACCESS_CLIENT_SECRET`

Pre Windows Task Scheduler použi `run-bridge.ps1` (číta premenné z User/Process prostredia, neukladá žiadne tajomstvá do súborov).
