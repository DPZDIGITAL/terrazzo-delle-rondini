// Copia in dist quello che va pubblicato: il codice del server, i test e i file di progetto restano fuori.
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const radice = path.dirname(path.dirname(fileURLToPath(import.meta.url))), dist = path.join(radice, 'dist');
const fuori = new Set(['node_modules', 'netlify', 'lib', 'supabase', 'scripts', 'test', 'dist', 'package.json', 'package-lock.json', 'netlify.toml', 'README.md']);
await rm(dist, { recursive: true, force: true }); await mkdir(dist);
for (const n of await readdir(radice)) if (!n.startsWith('.') && !fuori.has(n)) await cp(path.join(radice, n), path.join(dist, n), { recursive: true });
// Protezioni del browser per le pagine pubbliche. Gestionale e check-in hanno le loro, più strette, in netlify.toml.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
const pagine = (await readdir(dist)).filter(n => n.endsWith('.html')).flatMap(n => n === 'index.html' ? ['/', '/index.html'] : [`/${n}`, `/${n.slice(0, -5)}`]);
await writeFile(path.join(dist, '_headers'), pagine.map(p => `${p}\n  Content-Security-Policy: ${CSP}\n  X-Frame-Options: SAMEORIGIN\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()\n  Strict-Transport-Security: max-age=31536000\n`).join(''));
console.log('dist pronta');
