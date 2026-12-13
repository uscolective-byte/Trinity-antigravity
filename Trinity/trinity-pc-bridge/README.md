# Trinity PC Bridge 2.0

Lokálny klient bezpečne prepája Trinity Worker s používateľovým počítačom. Worker vytvára auditovanú akciu, zmenové operácie čakajú na samostatné schválenie a klient vracia potvrdenie s výsledkom alebo SHA-256 odtlačkom.

## Schopnosti

- čítanie a výpis súborov iba v povolených pracovných priečinkoch,
- vytvorenie, doplnenie a úprava súboru alebo adresára po schválení,
- otvorenie povolenej aplikácie a ovládanie aktívneho okna po schválení,
- screenshot, systémové informácie a notifikácie,
- bezpečné načítanie verejnej HTTP/HTTPS stránky,
- stiahnutie súboru do povoleného priečinka po schválení,
- Firecrawl, GitHub a nasadenie, ak sú osobitne nakonfigurované a schválené.

## Bezpečnostná politika

- `TRINITY_WORKSPACE_ROOTS` určuje povolené korene; všetky ostatné cesty sú odmietnuté.
- Kontrolujú sa aj symbolické odkazy, aby cesta neopustila workspace.
- `TRINITY_ALLOWED_APPS` obsahuje iba podporované aliasy aplikácií.
- Lokálne, loopback a privátne URL sú blokované; odpovede a downloady majú veľkostné limity.
- Ľubovoľný PowerShell je predvolene vypnutý (`TRINITY_ALLOW_SHELL=false`).
- Tajomstvá patria iba do lokálneho `.env` alebo chráneného správcu tajomstiev; necommitujú sa.

## Inštalácia a overenie

```powershell
cd trinity-pc-bridge
Copy-Item .env.example .env
# Doplň chránené hodnoty lokálne, nie do Git-u ani chatu.
npm test
npm start
```

Minimálne nastav `TRINITY_GATEWAY_KEY`, `TRINITY_URL` a `TRINITY_WORKSPACE_ROOTS`. Gateway kľúč musí zodpovedať Worker secretu. Voliteľné integrácie sa aktivujú iba prítomnosťou ich lokálnych premenných.

## Pripojenie z pracovnej plochy vo Windows

Skript `Install-TrinityDesktop.ps1` vytvorí priečinok **Trinity PC**, odkaz
**Pripojiť Trinity** na pracovnej ploche a automatické spustenie po prihlásení.
Tajomstvá zostávajú iba v lokálnom `.env`; odkazy ich neobsahujú.

```powershell
powershell -ExecutionPolicy Bypass -File .\Install-TrinityDesktop.ps1
```

Automatické spustenie možno odstrániť opätovným spustením s prepínačom
`-DisableAutoStart`. Pripojenie možno kedykoľvek ukončiť odkazom
**Odpojiť Trinity**.

## Nasadenie read-only PC MCP proxy na Railway

Toto nasadenie vytvorí verejný Streamable HTTP MCP endpoint na Railway. Lokálny
PC agent vytvára iba odchádzajúce HTTPS spojenie; Railway preto nepotrebuje
otvorený port na počítači ani Cloudflare Tunnel. Railway proxy sprístupňuje
iba `pc_status`, `pc_workspace_list` a `pc_workspace_read`. Lokálny System
Bridge musí bežať na `127.0.0.1:7788` a jeho existujúca politika naďalej
blokuje chránené cesty.

1. V Railway vytvor Node.js service z repozitára a nastav Root Directory na
   `/Trinity/trinity-pc-bridge`. Konfigurácia v `railway.json` spustí
   `npm run start:railway`, health check `/health` a jednu repliku (fronta je
   zámerne v pamäti procesu). Služba predvolene počúva na `7880`; ak Railway
   nastaví `PORT`, použije sa jeho hodnota. Ak chceš port pevne nastaviť,
   pridaj v Railway Variables `PORT=7880`.
2. V Railway Variables nastav dva odlišné náhodné secret hodnoty:
   `TRINITY_MCP_CLIENT_TOKEN` a `TRINITY_MCP_AGENT_TOKEN`, obe aspoň 32 znakov.
   Nikdy ich nedávaj do Gitu ani do chatu. Po deployi skopíruj verejnú HTTPS
   doménu Railway.
3. Na PC v `.env` nastav `TRINITY_RAILWAY_URL`,
   `TRINITY_MCP_AGENT_TOKEN` (rovnaká hodnota ako v Railway),
   `TRINITY_LOCAL_MCP_URL=http://127.0.0.1:7788/mcp` a bridge credential
   `TRINITY_BRIDGE_TOKEN` alebo `TRINITY_LOCAL_TOKEN`. Spusti System Bridge a
   potom `npm run start:agent`.
4. MCP klient nastav na `https://<tvoja-doména>.up.railway.app/mcp` s hlavičkou
   `Authorization: Bearer <TRINITY_MCP_CLIENT_TOKEN>`. Over pripojenie cez
   `GET /health`; úspešný HTTP status sám osebe nepotvrdzuje, že PC agent je
   pripojený — vyžaduj `pc_agent_connected: true`.

Railway verejná URL používa HTTPS na porte 443; `7880` je interný port služby,
preto do MCP URL nevkladaj `:7880`.

Lokálne testy proxy: `npm test`. Railway deployment ani živé PC pripojenie sa
nepotvrdia, kým ich nenasadíš a neoveríš cez vlastný Railway projekt.
