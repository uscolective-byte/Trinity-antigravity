import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultDist = fileURLToPath(new URL('../../dist/', import.meta.url));
const canonicalConfig = new URL('../../wrangler.jsonc', import.meta.url);

// Wrangler's dry-run bundle uses the source entry's basename with a .js extension.
// Read the canonical config rather than assuming the legacy index.js entry.
export function loadTrinityWorkerModules(distDir = defaultDist) {
  const { main } = JSON.parse(readFileSync(canonicalConfig, 'utf8').replace(/^\uFEFF/, ''));
  if (typeof main !== 'string' || !main.trim()) throw new Error('Canonical Wrangler entry is missing');
  const entry = basename(main, extname(main)) + '.js';
  const mainPath = resolve(distDir, entry);
  const info = statSync(mainPath, { throwIfNoEntry: false });
  if (!info?.isFile() || info.size === 0) {
    throw new Error(`Missing canonical Worker bundle ${mainPath}; run npm --prefix Trinity run build first`);
  }

  return [
    { type: 'ESModule', path: mainPath },
    ...readdirSync(distDir, { withFileTypes: true })
      .filter(file => file.isFile() && file.name !== entry && file.name !== 'index.js' &&
        !/\.(map|md)$/i.test(file.name))
      .map(file => ({
        type: /\.(png|webp)$/i.test(file.name) ? 'Data' : 'Text',
        path: resolve(distDir, file.name),
      })),
  ];
}
