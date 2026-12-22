// Prepara la cartella dist da pubblicare: il sito com'è, più il gestionale con la libreria di accesso.
// Il codice delle funzioni, i test e node_modules restano fuori.
import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const radice = path.dirname(path.dirname(fileURLToPath(import.meta.url))), dist = path.join(radice, 'dist');
const fuori = new Set(['node_modules', 'netlify', 'scripts', 'test', 'dist', 'package.json', 'package-lock.json', 'netlify.toml', 'README.md']);

await rm(dist, { recursive: true, force: true }); await mkdir(dist);
for (const n of await readdir(radice)) if (!n.startsWith('.') && !fuori.has(n)) await cp(path.join(radice, n), path.join(dist, n), { recursive: true });
await build({ entryPoints: [path.join(radice, 'netlify/gestionale/accesso.mjs')], outfile: path.join(dist, 'gestionale/accesso.js'), bundle: true, format: 'iife', globalName: 'Accesso', platform: 'browser', target: 'es2022', minify: true, legalComments: 'eof' });
console.log('dist pronta');
