# Auru-Dev-Worker preview

Optional Cloudflare Workers preview for the **Auru Dev — Obsidian & Champagne Atelier** UI. Production domains `auru.space` and `auru.dev` are served by the unified **Trinity** Worker (`Trinity/`).

## Architecture

- **Preview only:** this Worker has no custom domain; `auru.dev` must not be assigned to it.
- **Zero Shared Mutable Resources:** `Auru-Dev-Worker` holds no direct D1, KV, R2, or Secrets Store bindings, preventing state drift or staging collisions.
- **Private Service Binding RPC:** Allowlisted `/api/*`, `/pay/*`, `/tetrakis-logo.png`, and legal routes proxy privately over Cloudflare's zero-hop `TRINITY_CORE` service binding (`service: "trinity"`). When unbound, API calls fail closed with HTTP `503` (Truth Policy 2.1).
- **Lean Built-From-Scratch UI:** Handcrafted Obsidian (`#09090b`) & Brushed Champagne (`#d6b676`) Atelier interface with Warm Alabaster (`#faf9f6`) daylight mode, 5 focused sections (Chat, Tetrakis `$TTK` Space, `@wallet`, Encrypted Vault & Connectors, Documentation), and `⌘K` Command Palette.

## Commands

```bash
npm --prefix Auru-Dev-Worker test
npm --prefix Auru-Dev-Worker run build
```

Production deployments of both public domains are handled by the unified Trinity Worker. This package is tested and dry-run built in CI; it is not deployed to either production hostname.
