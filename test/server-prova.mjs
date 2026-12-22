// Gestionale completo in locale: npm run build && npm run prova, poi http://localhost:8130/gestionale/
// Entra con alex@esempio.it e password-di-prova-1. I dati spariscono alla chiusura.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { crea, utenti } from '../netlify/gestionale/servizio.mjs';
import { ELENCO, finto, magazzino } from './finta.mjs';

const porta = 8130, dist = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'dist'), f = finto(), { st } = await magazzino();
const api = crea({ identita: f.identita, magazzino: () => st, ammessi: () => utenti(ELENCO) });
const csp = (await readFile(path.join(dist, '../netlify.toml'), 'utf8')).match(/Content-Security-Policy = "(.+)"/)[1];
const TIPI = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', ico: 'image/x-icon', webmanifest: 'application/json' };

createServer(async (q, r) => {
  const u = new URL(q.url, `http://localhost:${porta}`), pezzi = []; for await (const p of q) pezzi.push(p); const corpo = Buffer.concat(pezzi).toString();
  if (u.pathname.startsWith('/__prova/')) { const [, , cosa, x] = u.pathname.split('/'); if (cosa === 'iscrizioni') f.stato.disable_signup = x === 'chiuse'; else f.stato[cosa](); return r.end('ok'); }
  if (u.pathname.startsWith('/.netlify/identity/')) { const [s, d] = f.rispondi(q.method, u.pathname.slice(19), corpo, q.headers.authorization); r.writeHead(s, { 'content-type': 'application/json' }); return r.end(d && JSON.stringify(d)); }
  if (u.pathname === '/api/gestionale') { const x = await api(new Request(u, { method: q.method, headers: q.headers, ...(corpo && { body: corpo }) }), {}); r.writeHead(x.status, Object.fromEntries(x.headers)); return r.end(await x.text()); }
  try {
    const file = path.join(dist, path.normalize(u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname)), dati = await readFile(file);
    r.writeHead(200, { 'content-type': TIPI[path.extname(file).slice(1)] || 'application/octet-stream', ...(u.pathname.startsWith('/gestionale/') && { 'content-security-policy': csp }) }); r.end(dati);
  } catch { r.writeHead(404); r.end(); }
}).listen(porta, () => console.log(`http://localhost:${porta}/gestionale/`));
