// Gestionale completo in locale: npm run build && npm run prova, poi http://localhost:8130/gestionale/
// Entra con alex@esempio.it e password-di-prova-1. Serve Postgres (vedi finta.mjs).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { crea } from '../supabase/functions/gestionale/servizio.mjs';
import { posta } from '../lib/posta.mjs';
import { accessiFinti, cassettoFinto, database, primo } from './finta.mjs';

const porta = 8130, dist = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'dist'), { db, pool } = await database('rondini_prova'), accessi = accessiFinti(pool);
await primo(db, accessi);
// Qualche luogo per provare il check-in; quelli veri si caricano da Alloggiati Web
await db('g_luoghi_importa', { p_testo: "411109016,LAPEDONA,FM,\n411109006,FERMO,FM,\n403015146,MILANO,MI,\n412058091,ROMA,RM,", p_stato: false }); await db('g_luoghi_importa', { p_testo: '100000100,ITALIA,ES,\n100000216,GERMANIA,ES,\n100000215,FRANCIA,ES,', p_stato: true }); const cassetto = cassettoFinto();
// Portale finto: risponde a ogni link con una prenotazione e una chiusura
const prendi = async u => { const g = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10).replaceAll('-', ''); return u.includes('guasto') ? new Response('', { status: 404 }) : new Response(`BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:uno@airbnb.com\r\nDTSTART;VALUE=DATE:${g(40)}\r\nDTEND;VALUE=DATE:${g(43)}\r\nSUMMARY:Reserved\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`); };
// Gli avvisi passano dalla stessa casella finta: il codice per entrare si legge da /__posta
const avvisa = async (id, codice) => (await (await caselle.servi(new Request(`http://localhost:${porta}/api/email`, { method: 'POST', body: JSON.stringify({ azione: 'avviso', id, codice }) }))).json()).spedita === true;
const api = crea({ accessi, db, cassetto, prendi, avvisa, origini: /^http:\/\/localhost:8130$/ });
// Casella finta: le email restano in memoria e si leggono da /__posta
const spedite = [], caselle = posta({ env: { GMAIL_USER: 'casella@esempio.it', GMAIL_APP_PASSWORD: 'finta', CONFIRM_SECRET: 'finto' }, trasporto: () => ({ sendMail: async m => { if (m.to.includes('guasta')) throw Object.assign(new Error(), { code: 'EENVELOPE' }); spedite.push(m); } }), prendi: (u, o) => api(new Request(`http://localhost:${porta}/api/gestionale`, { ...o, headers: { ...o.headers, origin: o.headers.origin.startsWith('https://ilterr') ? `http://localhost:${porta}` : o.headers.origin } })) });
const cspS = (await readFile(path.join(dist, '_headers'), 'utf8')).match(/Content-Security-Policy: (.+)/)[1];
const [cspG, cspC] = [...(await readFile(path.join(dist, '../netlify.toml'), 'utf8')).matchAll(/Content-Security-Policy = "(.+)"/g)].map(m => m[1]), csp = p => p.startsWith('/gestionale/') ? cspG : p.startsWith('/checkin/') ? cspC : cspS;
const TIPI = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', ico: 'image/x-icon', webmanifest: 'application/json' };

createServer(async (q, r) => {
  const u = new URL(q.url, `http://localhost:${porta}`), pezzi = []; for await (const p of q) pezzi.push(p);
  if (u.pathname.startsWith('/__prova/')) { accessi[u.pathname.slice(9)](); return r.end('ok'); }
  if (u.pathname.startsWith('/__doc/')) { const d = cassetto.m.get(u.pathname.slice(7)); r.writeHead(d ? 200 : 404, { 'content-type': d?.t ?? 'text/plain' }); return r.end(d?.b); }
  if (u.pathname.startsWith('/api/calendario/')) { u.searchParams.set('ics', u.pathname.slice(16)); u.pathname = '/api/gestionale'; }
  if (u.pathname === '/__posta') { if (u.searchParams.has('coda')) await caselle.automatici(); r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(spedite)); }
  if (u.pathname === '/api/email') { const x = await caselle.servi(new Request(u, { method: q.method, headers: q.headers, ...(pezzi.length && { body: Buffer.concat(pezzi) }) })); r.writeHead(x.status, { 'content-type': x.headers.get('content-type'), 'set-cookie': x.headers.getSetCookie() }); return r.end(await x.text()); }
  if (u.pathname === '/api/sito') u.pathname = '/api/gestionale';
  if (u.pathname === '/api/muse') { u.search = '?muse=1'; u.pathname = '/api/gestionale'; }
  if (u.pathname === '/api/gestionale') { const x = await api(new Request(u, { method: q.method, headers: q.headers, ...(pezzi.length && { body: Buffer.concat(pezzi) }) })); r.writeHead(x.status, { 'content-type': x.headers.get('content-type'), 'set-cookie': x.headers.getSetCookie() }); return r.end(Buffer.from(await x.arrayBuffer())); }
  try {
    const file = path.join(dist, path.normalize(u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname)), dati = await readFile(file);
    r.writeHead(200, { 'content-type': TIPI[path.extname(file).slice(1)] || 'application/octet-stream', ...(csp(u.pathname) && { 'content-security-policy': csp(u.pathname) }) }); r.end(dati);
  } catch { r.writeHead(404); r.end(); }
}).listen(porta, () => console.log(`http://localhost:${porta}/gestionale/`));
