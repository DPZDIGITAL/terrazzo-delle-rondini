import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { apparecchio, crea } from '../supabase/functions/gestionale/servizio.mjs';
import { posta } from '../lib/posta.mjs';
import modulo from '../lib/email-template.js';
import { accessiFinti, database, primo } from './finta.mjs';

const SITO = 'https://ilterrazzodellerondini.it', PW = 'password-di-prova-1', spedite = []; let db, pool, api, caselle, acc, guasta = false;
before(async () => {
  ({ db, pool } = await database('rondini_sicurezza')); acc = accessiFinti(pool); await primo(db, acc);
  caselle = posta({ env: { GMAIL_USER: 'casella@esempio.it', GMAIL_APP_PASSWORD: 'x' }, prendi: (u, o) => api(new Request(u, o)), trasporto: () => ({ async sendMail(m) { if (guasta) throw new Error('ferma'); spedite.push(m); } }) });
  const avvisa = async (id, codice) => (await (await caselle.servi(new Request(SITO + '/api/email', { method: 'POST', body: JSON.stringify({ azione: 'avviso', id, codice }) }))).json()).spedita === true;
  api = crea({ accessi: acc, db, avvisa, origini: /^https:\/\/ilterrazzodellerondini\.it$/ });
});
after(() => pool.end());
// Un browser: tiene i suoi cookie come quelli veri
function browser() {
  const b = {}; return { b, async fai(azione, x = {}) {
    const r = await api(new Request(SITO + '/api/gestionale', { method: azione ? 'POST' : 'GET', headers: { origin: SITO, cookie: Object.entries(b).map(c => c.join('=')).join('; '), 'user-agent': 'Mozilla/5.0 (iPhone) Safari/605' }, ...(azione && { body: JSON.stringify({ azione, ...x }) }) }));
    for (const c of r.headers.getSetCookie()) { const [, n, v] = c.match(/^([^=]+)=([^;]*)/); if (v) b[n] = v; else delete b[n]; } return { s: r.status, d: await r.json() };
  } };
}
const entra = (w, x = {}) => w.fai('entra', { email: 'alex@esempio.it', password: PW, ...x }), codice = () => spedite.at(-1).text.match(/^\d{6}$/m)[0], sbagliato = c => String((+c + 1) % 1e6).padStart(6, '0');
const pulisci = () => pool.query('delete from gestionale.tentativi; delete from gestionale.accessi; delete from gestionale.codici'), casa = browser();

test('da un dispositivo nuovo serve il codice, poi non più', async () => {
  const r = await entra(casa); assert.deepEqual(r, { s: 200, d: { codice: true } }); assert.ok(!casa.b.rondini_accesso); assert.equal((await casa.fai()).s, 401);
  assert.equal(spedite.length, 1); assert.equal(spedite[0].to, 'alex@esempio.it'); const c = codice(); assert.ok(!JSON.stringify((await pool.query('select * from gestionale.codici')).rows).includes(c));
  assert.equal((await entra(casa, { codice: sbagliato(c) })).s, 400); assert.equal((await entra(browser(), { codice: c })).s, 400); // il codice vale solo nel browser che l'ha chiesto
  assert.equal((await entra(casa, { codice: c, password: 'no' })).s, 400); assert.equal((await entra(casa, { codice: c })).d.utente.nome, 'Alex'); assert.equal((await casa.fai()).s, 200);
  await casa.fai('esci'); assert.equal((await entra(casa)).d.utente.nome, 'Alex'); assert.equal(spedite.length, 1);
});
test('codici: cinque prove, uno al minuto, cinque all\'ora, e si dice se la posta è ferma', async () => {
  await pulisci(); const w = browser(); await entra(w); const c = codice(), n = spedite.length; for (let i = 0; i < 5; i++) assert.match((await entra(w, { codice: sbagliato(c) })).d.errore, /non è giusto/); assert.match((await entra(w, { codice: c })).d.errore, /non vale più/);
  assert.equal((await entra(w)).d.codice, true); assert.equal(spedite.length, n);
  for (let i = 0; i < 4; i++) assert.equal((await entra(browser())).d.codice, true); assert.equal((await entra(browser())).s, 429);
  await pulisci(); guasta = true; const g = browser(); assert.equal((await entra(g)).s, 503); guasta = false; assert.equal((await entra(g)).d.codice, true); assert.equal((await entra(g, { codice: codice() })).s, 200);
});
test('troppi tentativi: si ferma chi prova, non chi è di casa', async () => {
  await pulisci(); const n = spedite.length, r = await Promise.all(Array.from({ length: 20 }, () => entra(browser(), { password: 'a caso' }))); assert.equal(r.filter(x => x.s === 400).length, 8); assert.equal(r.filter(x => x.s === 429).length, 12);
  assert.equal((await entra(browser())).s, 429); await new Promise(f => setTimeout(f, 200)); assert.deepEqual(spedite.slice(n).map(m => m.subject), ['Troppi tentativi di entrare · Il Terrazzo delle Rondini']);
  assert.equal((await entra(casa)).s, 200); for (let i = 0; i < 10; i++) assert.equal((await entra(casa, { password: 'no' })).s, 400); assert.equal((await entra(casa, { password: 'no' })).s, 429);
  await pool.query("update gestionale.tentativi set quando = quando - interval '16 minutes'"); assert.equal((await entra(casa)).s, 200); assert.equal((await entra(browser(), { email: 'nessuno@esempio.it' })).s, 400);
});
test('uscire dagli altri dispositivi, registro e avvisi', async () => {
  await pulisci(); const w = browser(); await entra(w); await entra(w, { codice: codice() }); assert.equal((await w.fai()).s, 200);
  const r = await casa.fai('esci-altri'); assert.equal(r.s, 200); assert.equal(r.d.accessi[0].tipo, 'uscite'); assert.equal(r.d.accessi[0].dispositivo, 'Safari su iPhone'); assert.equal((await w.fai()).s, 401); assert.equal((await casa.fai()).s, 200);
  await pulisci(); assert.equal((await entra(w)).d.codice, true); assert.equal((await entra(casa)).d.utente.nome, 'Alex');
  const n = spedite.length, g = (await casa.fai('persona-nuova', { nome: 'Graziella', email: 'g@esempio.it', ruolo: 'collaboratore' })).d, t = browser(); await t.fai('scegli', { gettone: g.link.split('=')[1], password: 'password-graziella' }); assert.equal((await t.fai()).s, 200);
  await casa.fai('password', { attuale: PW, nuova: 'password-nuova-1' }); await new Promise(f => setTimeout(f, 200)); assert.deepEqual(spedite.slice(n).map(m => m.subject.split(' ·')[0]), ['Nuova persona nel gestionale', 'Password cambiata']);
  const suoi = (await t.fai('accessi')).d.accessi; assert.ok(suoi.length && suoi.every(a => a.nome === 'Graziella')); assert.ok((await casa.fai('accessi')).d.accessi.some(a => a.nome === 'Graziella')); assert.equal((await browser().fai('accessi')).s, 401);
});
test('chi era già dentro diventa di casa senza codice', async () => { const { rondini_noto, ...b } = casa.b; const w = browser(); Object.assign(w.b, b); assert.equal((await w.fai()).s, 401); Object.assign(w.b, b);
  await pool.query("insert into auth.sessions values ($1, now() - interval '1 hour')", [acc.sessione(b.rondini_accesso)]); assert.equal((await w.fai()).s, 200); assert.ok(w.b.rondini_noto); assert.equal((await casa.fai('accessi')).d.accessi[0].tipo, 'gia'); });
test('un avviso inventato non spedisce niente', async () => {
  const n = spedite.length; for (const x of [{ id: crypto.randomUUID() }, { id: crypto.randomUUID(), codice: '123456' }, { id: 'x' }, {}]) assert.equal((await (await caselle.servi(new Request(SITO, { method: 'POST', body: JSON.stringify({ azione: 'avviso', ...x }) }))).json()).spedita, false); assert.equal(spedite.length, n);
});
test('modulo del sito: niente link altrui né testo libero a nome nostro', async () => {
  const d = { nome: 'Anna Neri', email: 'anna@esempio.it', telefono: '333 1234567', whatsapp: 'https://truffa.example', soluzione: 'Appartamento', arrivo: '2028-07-01', partenza: '2028-07-03', ospiti: '5', bambini: '0', prezzo: '120 € a notte dal 28 giugno (media stagione); 160 € a notte dal 1 luglio (alta stagione)' };
  const o = modulo.ownerEmail(d).html; assert.ok(!o.includes('truffa')); assert.match(o, /wa\.me\/393331234567/); assert.match(modulo.guestEmail(modulo.perOspite(d)).html, /160 € a notte/);
  const x = modulo.perOspite({ ...d, nome: 'Vinci-su-www.truffa.example subito', prezzo: 'paga su https://truffa.example', note: 'https://truffa.example' }); assert.ok(!modulo.guestEmail(x).html.includes('truffa')); assert.ok(!modulo.guestEmail(x).text.includes('truffa'));
  for (const y of [{ soluzione: 'Paga qui' }, { arrivo: 'adesso' }, { ospiti: '5 https://x.y' }, { email: 'a@b.it, c@d.it' }, { email: '' }, { partenza: '2028-06-01' }]) assert.equal(modulo.perOspite({ ...d, ...y }), null);
  const q = email => api(new Request(SITO, { method: 'POST', headers: { origin: SITO }, body: JSON.stringify({ azione: 'risposta', email }) })).then(r => r.json()).then(r => r.si); assert.deepEqual([await q('a@b.it'), await q('A@b.it'), await q('a@b.it'), await q('c@d.it')], [true, true, false, true]);
});
test('dispositivi', () => { assert.equal(apparecchio('Mozilla/5.0 (Windows NT 10.0) AppleWebKit Chrome/140 Safari/537'), 'Chrome su Windows'); assert.equal(apparecchio('<script>'), 'Programma sconosciuto'); });
test('il modulo entra pulito, e quello che non torna resta fuori', async () => {
  await pool.query("delete from gestionale.prenotazioni"); const x = { nome: '  Anna\u202e   Neri\u0000 ', telefono: '+39 333 123-4567', email: ' Anna@Esempio.it ', soluzione: 'Appartamento', arrivo: '2028-07-01', partenza: '2028-07-03', ospiti: '2', bambini: '0', note: 'Ciao\r\n\r\n\r\n\r\nvengo  con il cane\u200b' }, w = browser();
  assert.equal((await w.fai('richiesta', x)).s, 200); const r = (await pool.query('select nome, tel, email, note from gestionale.prenotazioni')).rows; assert.deepEqual(r, [{ nome: 'Anna Neri', tel: '+39 333 123-4567', email: 'anna@esempio.it', note: 'Ciao\n\nvengo con il cane' }]);
  for (const o of [{ nome: 'vinci su www.truffa.example' }, { nome: '<b>Anna</b>' }, { nome: '12' }, { nome: 7 }, { telefono: 'chiamami' }, { telefono: '' }, { email: 'a@b' }, { email: 'a@b.it, c@d.it' }, { email: null }, { note: 'http://a.b http://c.d http://e.f' }, { note: {} }, { soluzione: 'toString' }, { arrivo: '2026-01-01', partenza: '2028-07-03' }, { ospiti: '99' }]) assert.equal((await w.fai('richiesta', { ...x, ...o })).s, 400, JSON.stringify(o));
  assert.equal((await pool.query('select 1 from gestionale.prenotazioni')).rowCount, 1);
});
test('le pagine pubbliche non portano all\'area riservata', async () => {
  const { readdir, readFile } = await import('node:fs/promises'), su = new URL('../sito/', import.meta.url), f = (await readdir(su, { recursive: true })).filter(n => /\.(html|js|xml|txt|webmanifest)$/.test(n)); assert.ok(f.length > 8);
  for (const n of [...f, '../checkin/checkin.js', '../checkin/index.html']) assert.ok(!/\/gestionale|supabase\.co/i.test(await readFile(new URL(n, su), 'utf8')), n);
});
