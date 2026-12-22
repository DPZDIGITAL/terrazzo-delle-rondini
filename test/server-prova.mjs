// Gestionale completo in locale: npm run build && npm run prova, poi http://localhost:8130/gestionale/
// Entra con alex@esempio.it e password-di-prova-1. Serve Postgres (vedi finta.mjs).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { crea } from '../supabase/functions/gestionale/servizio.mjs';
import { accessiFinti, database, primo } from './finta.mjs';

const porta = 8130, dist = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'dist'), { db, pool } = await database('rondini_prova'), accessi = accessiFinti(pool);
await primo(db, accessi); const api = crea({ accessi, db, origini: /^http:\/\/localhost:8130$/ });
const csp = (await readFile(path.join(dist, '../netlify.toml'), 'utf8')).match(/Content-Security-Policy = "(.+)"/)[1];
const TIPI = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', ico: 'image/x-icon', webmanifest: 'application/json' };

createServer(async (q, r) => {
  const u = new URL(q.url, `http://localhost:${porta}`), pezzi = []; for await (const p of q) pezzi.push(p);
  if (u.pathname.startsWith('/__prova/')) { accessi[u.pathname.slice(9)](); return r.end('ok'); }
  if (u.pathname === '/api/gestionale') { const x = await api(new Request(u, { method: q.method, headers: q.headers, ...(pezzi.length && { body: Buffer.concat(pezzi) }) })); r.writeHead(x.status, { 'content-type': x.headers.get('content-type'), 'set-cookie': x.headers.getSetCookie() }); return r.end(await x.text()); }
  try {
    const file = path.join(dist, path.normalize(u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname)), dati = await readFile(file);
    r.writeHead(200, { 'content-type': TIPI[path.extname(file).slice(1)] || 'application/octet-stream', ...(u.pathname.startsWith('/gestionale/') && { 'content-security-policy': csp }) }); r.end(dati);
  } catch { r.writeHead(404); r.end(); }
}).listen(porta, () => console.log(`http://localhost:${porta}/gestionale/`));
