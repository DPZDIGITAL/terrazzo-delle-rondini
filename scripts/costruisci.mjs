// Copia in dist quello che va pubblicato: il codice del server, i test e i file di progetto restano fuori.
import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const radice = path.dirname(path.dirname(fileURLToPath(import.meta.url))), dist = path.join(radice, 'dist');
const fuori = new Set(['node_modules', 'netlify', 'lib', 'supabase', 'scripts', 'test', 'dist', 'package.json', 'package-lock.json', 'netlify.toml', 'README.md']);
await rm(dist, { recursive: true, force: true }); await mkdir(dist);
for (const n of await readdir(radice)) if (!n.startsWith('.') && !fuori.has(n)) await cp(path.join(radice, n), path.join(dist, n), { recursive: true });
console.log('dist pronta');
