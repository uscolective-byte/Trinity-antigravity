import {readFileSync,writeFileSync} from 'node:fs';
const config = JSON.parse(readFileSync(new URL('../Trinity/wrangler.jsonc',import.meta.url),'utf8'));
const targets = Object.fromEntries(config.services.map(({binding,service})=>[binding,service]));
if (Object.keys(targets).length !== config.services.length) throw Error('Duplicate service binding');
writeFileSync(new URL('../Trinity/src/service-targets.json',import.meta.url),JSON.stringify(targets,null,2)+'\n');
