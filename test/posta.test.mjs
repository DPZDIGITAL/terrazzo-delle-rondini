import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { crea } from '../supabase/functions/gestionale/servizio.mjs';
import { posta } from '../lib/posta.mjs';
import Email from '../gestionale/email.js';
import modulo from '../lib/email-template.js';
import { DI_CASA, accessiFinti, database, primo } from './finta.mjs';

const SITO = Email.SITO, spedite = [], env = { GMAIL_USER: 'casella@esempio.it', GMAIL_APP_PASSWORD: 'x', CONFIRM_SECRET: 'segreto' }; let db, pool, api, alex, caselle;
const pren = (o = {}) => ({ nome: 'Rita <b>Neri</b>', canale: 'sito', sol: 'nido', dal: '2028-07-01', al: '2028-07-03', ospiti: 2, bambini: 0, stato: 'confermata', totale: 150, pagato: 50, email: 'rita@esempio.it', ...o });
before(async () => {
  ({ db, pool } = await database('rondini_posta')); const acc = accessiFinti(pool); await primo(db, acc); api = crea({ accessi: acc, db, origini: /^https:\/\/ilterrazzodellerondini\.it$/ }); alex = DI_CASA; alex = (await fai('entra', { email: 'alex@esempio.it', password: 'password-di-prova-1' })).c;
  caselle = posta({ env, prendi: (u, o) => api(new Request(u, o)), trasporto: () => ({ async sendMail(m) { if (m.to.startsWith('ko')) throw Object.assign(new Error(), { code: 'EAUTH' }); spedite.push(m); } }) });
});
after(() => pool.end());
async function fai(azione, x = {}, chi = alex) { const r = await api(new Request(SITO + '/api/gestionale', { method: 'POST', headers: { origin: SITO, ...(chi && { cookie: chi }) }, body: JSON.stringify({ azione, ...x }) })); return { s: r.status, d: await r.json(), c: r.headers.getSetCookie().map(y => y.split(';')[0]).join('; ') }; }
const salva = m => fai('salva', { modifiche: m }), leggi = async id => (await (await api(new Request(SITO + '/api/gestionale', { headers: { cookie: alex } }))).json()).stato.pren.find(b => b.id === id);
async function invia(x, { chi = alex, origin = SITO } = {}) { const r = await caselle.servi(new Request(SITO + '/api/email', { method: 'POST', headers: { origin, cookie: chi }, body: JSON.stringify({ azione: 'invia', id: 'xaaaa1', tipo: 'conferma', lingua: 'it', oggetto: 'Oggetto\nBcc: altri@esempio.it', testo: 'Ciao <script>', ...x }) })); return { s: r.status, d: await r.json() }; }

test('spedisce solo chi è entrato, dal nostro sito, all\'indirizzo della prenotazione', async () => {
  assert.equal((await salva({ pren: { xaaaa1: pren() } })).s, 200); assert.equal((await invia({}, { chi: '' })).s, 401); assert.equal((await invia({}, { origin: 'https://altro.it' })).s, 403); assert.equal(spedite.length, 0);
  assert.deepEqual(await invia({ a: 'altri@esempio.it' }), { s: 200, d: { ok: true } }); const m = spedite[0]; assert.equal(m.to, 'rita@esempio.it'); assert.equal(m.from.address, env.GMAIL_USER); assert.ok(!m.html.includes('<script>') && !m.html.includes('<b>Neri')); assert.match(m.html, /150 €/); assert.match(m.html, /dalle 15:00/); assert.match(m.text, /Da saldare: 100 €/);
  const s = (await leggi('xaaaa1')).msg; assert.equal(s.length, 1); assert.equal(s[0].e, 'inviata'); assert.equal(s[0].da, 'Alex'); assert.equal((await fai('messaggio', { id: s[0].id })).d.messaggio.testo, 'Ciao <script>');
  assert.match((await invia()).d.errore, /appena partita/); assert.equal(spedite.length, 1);
});
test('errori chiari e niente email a metà', async () => {
  await salva({ pren: { xaaaa2: pren({ dal: '2028-08-01', al: '2028-08-03', email: 'ko@esempio.it' }), xaaaa3: pren({ dal: '2028-09-01', al: '2028-09-03', email: 'uno@esempio.it, due@esempio.it' }) } });
  const r = await invia({ id: 'xaaaa2' }); assert.equal(r.s, 502); assert.match(r.d.errore, /password per le app/); assert.equal((await leggi('xaaaa2')).msg[0].e, 'errore'); assert.match((await invia({ id: 'xaaaa3' })).d.errore, /email valida/);
  assert.match((await invia({ tipo: 'bonifico', importo: 50 })).d.errore, /IBAN/); assert.match((await invia({ tipo: 'rimborsato' })).d.errore, /importo/); assert.equal((await invia({ tipo: 'boh' })).s, 400); assert.equal((await invia({ testo: ' ' })).s, 400);
  const id = (await leggi('xaaaa2')).msg[0].id; assert.equal((await fai('email-esito', { id, ok: true }, '')).d.ok, false);
  assert.equal((await posta({ env: {} }).servi(new Request(SITO, { method: 'POST', body: '{"azione":"invia"}' }))).status, 503);
});
test('il bonifico porta IBAN e importo, l\'arrivo il link del check-in', async () => {
  await salva({ imp: { attivita: { iban: 'IT00X0000000000000000000000', intestatario: 'Nome Cognome', altro: [] } } }); assert.equal((await invia({ tipo: 'bonifico', importo: 100.5 })).s, 200); assert.match(spedite.at(-1).html, /IT00 X000/); assert.match(spedite.at(-1).html, /100,50 €/);
  assert.equal((await invia({ tipo: 'arrivo', lingua: 'en' })).s, 200); assert.match(spedite.at(-1).html, /checkin\/#[\w-]{43}/);
});
test('saluti automatici: solo prenotazioni dirette, di giorno, una volta sola', async () => {
  const g = (await pool.query(`select to_char((now() at time zone 'Europe/Rome')::date + x, 'YYYY-MM-DD') as g from generate_series(-9, 1) x`)).rows.map(r => r.g), [vecchia, prima, ieri, oggi] = [g[6], g[7], g[8], g[9]];
  await salva({ pren: { xbbbb1: pren({ dal: prima, al: oggi, email: 'oggi@esempio.it' }), xbbbb2: pren({ sol: 'volo', dal: ieri, al: oggi, canale: 'airbnb', email: 'airbnb@esempio.it' }), xbbbb3: pren({ dal: g[0], al: vecchia, email: 'vecchia@esempio.it' }), xbbbb4: pren({ sol: 'volo', dal: prima, al: ieri, email: 'ieri@esempio.it' }) } });
  const coda = async ora => { const k = (await pool.query('select impronta from gestionale.posta_auto')).rows[0]?.impronta ?? 'x'; return db('g_posta_coda', { p_impronta: k, p_adesso: `${oggi}T${ora}:00+01:00` }); };
  assert.deepEqual(await coda('14:00'), []); const auto = attivi => caselle.servi(new Request(SITO + '/api/email', { method: 'POST', headers: { origin: SITO, cookie: alex }, body: JSON.stringify({ azione: 'auto', attivi }) }));
  assert.equal((await auto(true)).status, 200); assert.deepEqual(await coda('05:00'), []); assert.deepEqual(await db('g_posta_coda', { p_impronta: 'sbagliata', p_adesso: `${oggi}T14:00:00+01:00` }), []);
  const c = await coda('14:00'); assert.deepEqual(c.map(x => x.pren.email), ['oggi@esempio.it']); assert.deepEqual(await coda('14:00'), []); assert.equal((await auto(false)).status, 200); assert.equal((await pool.query('select 1 from gestionale.posta_auto')).rowCount, 0);
  assert.equal((await fai('messaggio-segna', { id: 'xbbbb2', canale: 'whatsapp', tipo: 'saluti', oggetto: 'Grazie' })).s, 200); const m = (await leggi('xbbbb2')).msg[0]; assert.equal(m.c, 'whatsapp'); await fai('messaggio-togli', { id: m.id }); assert.equal((await leggi('xbbbb2')).msg, undefined);
});
test('testi: portali senza link, lingue, email del modulo', () => {
  const b = pren({ nome: 'Ann Lee' }); for (const t of Object.keys(Email.TIPI)) for (const l of ['it', 'en']) { const o = Email.bozza(t, b, { l }), h = Email.html(t, b, { l, ...o, importo: 10 }); assert.match(h, /img\/logo\.png/); assert.ok(!/\{|undefined|\bnull\b|NaN/.test(h.replace(/style="[^"]*"/g, '')), t + l); assert.ok(!/—/.test(h)); }
  assert.ok(!Email.saluti({ ...b, canale: 'airbnb' }, 'it').includes('http')); assert.ok(!Email.html('saluti', { ...b, canale: 'airbnb' }, { l: 'it', testo: 'x' }).includes('maps')); assert.ok(Email.saluti(b, 'en', { link: 'https://x.it/r' }).includes('https://x.it/r')); assert.equal(Email.lingua({ paese: 'Francia' }), 'en'); assert.equal(Email.lingua({ paese: '' }), 'it');
  const d = { nome: 'Anna <i>', email: 'a@b.it', soluzione: 'Appartamento', arrivo: '2028-07-01', partenza: '2028-07-03', ospiti: '5', prezzo: '160 € a notte (alta stagione)', note: 'x' }; assert.match(modulo.guestEmail(d).html, /160 € a notte/); assert.match(modulo.ownerEmail(d).html, /gestionale\/#prenotazioni/); assert.ok(!modulo.ownerEmail(d).html.includes('<i>')); assert.match(modulo.confirmedEmail(d, { totale: '480 €' }).html, /480 €/);
});
