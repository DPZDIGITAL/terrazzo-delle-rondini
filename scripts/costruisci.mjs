// Prepara in dist quello che va pubblicato: il sito (sito/) in cima, poi gestionale/ e checkin/. Tutto il resto resta fuori.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { PEZZI } from './pezzi.mjs';

const radice = path.dirname(path.dirname(fileURLToPath(import.meta.url))), dist = path.join(radice, 'dist');
await rm(dist, { recursive: true, force: true }); await mkdir(dist);
const sorgenti = new Set(PEZZI.map(p => path.join(radice, p.da))), copia = (da, a) => cp(path.join(radice, da), path.join(dist, a), { recursive: true, filter: f => !sorgenti.has(f) });
await copia('sito', ''); await copia('gestionale', 'gestionale'); await copia('checkin', 'checkin');
// Unisce i pezzi. Un errore di scrittura in un pezzo ferma la pubblicazione, così online resta la versione di prima.
for (const { file, da, gruppi } of PEZZI) {
  const elenco = gruppi.flatMap(g => g.pezzi), presenti = await readdir(path.join(radice, da)), js = file.endsWith('.js');
  const fuori = [...presenti.filter(n => !elenco.includes(n)), ...elenco.filter((n, i) => !presenti.includes(n) || elenco.indexOf(n) !== i)];
  if (fuori.length) throw new Error(`${da}: ${fuori.join(', ')} non corrisponde all'elenco in scripts/pezzi.mjs`);
  const leggi = async n => { const t = await readFile(path.join(radice, da, n), 'utf8'); if (js) new vm.Script(`(() => {${t}\n})`, { filename: `${da}/${n}` }); return t; };
  let tutto = ''; for (const { apre = '', pezzi, chiude = '' } of gruppi) tutto += apre + (await Promise.all(pezzi.map(leggi))).join('') + chiude;
  if (js) new vm.Script(tutto, { filename: file });
  await writeFile(path.join(dist, file), tutto);
}
// Protezioni del browser per le pagine pubbliche. Gestionale e check-in hanno le loro, più strette, in netlify.toml.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
const pagine = (await readdir(dist)).filter(n => n.endsWith('.html')).flatMap(n => n === 'index.html' ? ['/', '/index.html'] : [`/${n}`, `/${n.slice(0, -5)}`]);
await writeFile(path.join(dist, '_headers'), pagine.map(p => `${p}\n  Content-Security-Policy: ${CSP}\n  X-Frame-Options: SAMEORIGIN\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()\n  Strict-Transport-Security: max-age=31536000\n`).join(''));
console.log('dist pronta');
