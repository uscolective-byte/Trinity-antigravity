# Lokálny build

V koreňovom adresári skontroluj pracovnú vetvu. Príkazy na inštaláciu spúšťaj v čistom vývojovom prostredí, pretože `npm ci` nahrádza obsah príslušného `node_modules`.

```bash
git status --short
git rev-parse HEAD
node --version
npm ci
npm ci --prefix Trinity
npm run build
npm --prefix Trinity run build
```

| Príkaz | Očakávaný výstup |
| --- | --- |
| `npm run build` | Next.js zostaví web do `.next/`. |
| `npm --prefix Trinity run build` | Skript zostaví MCP aplikáciu a Wrangler vytvorí lokálny balík v `Trinity/dist/`. Výpis končí správou `--dry-run: exiting now.` |

Pred spoločnými testami nainštaluj závislosti samostatných balíkov, ktoré majú vlastný lockfile.

```bash
for package in Jericho-Worker contracts/tetrakis packages/crypto-core; do
  if test -f "$package/package-lock.json"; then
    npm ci --prefix "$package" || exit 1
  fi
done
npm test
```

Ak test Jericho hlási `ERR_PACKAGE_PATH_NOT_EXPORTED` pre `sha3.js`, porovnaj verzie cez `npm --prefix Jericho-Worker ls @noble/hashes`. Skontroluj, či sa knižnica načítala z adresára príslušného balíka.

Dokumentáciu zostavíš podľa [návodu pre MkDocs](../site-build.md). Po každom builde skontroluj `git status --short`, aby sa generované súbory nedostali do zmeny omylom.
