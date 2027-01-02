import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { crea } from '../supabase/functions/gestionale/servizio.mjs';
import { DI_CASA, accessiFinti, database, primo } from './finta.mjs';

const SITO = 'https://esempio.it'; let db, pool, acc, api, alex;
before(async () => { ({ db, pool } = await database('rondini_test')); acc = accessiFinti(pool); await primo(db, acc); api = crea({ accessi: acc, db, origini: /^https:\/\/esempio\.it$/ }); alex = (await fai('entra', { email: 'Alex@esempio.it ', password: 'password-di-prova-1' }, { chi: DI_CASA })).c; });
after(() => pool.end());
async function chiama(corpo, { chi = alex, origin = SITO, q = '' } = {}) {
  const r = await api(new Request(SITO + '/api/gestionale' + q, { method: corpo === null ? 'GET' : 'POST', headers: { ...(chi && { cookie: chi }), ...(origin && { origin }) }, ...(corpo !== null && { body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }) }));
  const cookie = r.headers.getSetCookie(); return { s: r.status, d: await r.json(), c: cookie.map(x => x.split(';')[0]).join('; '), cookie };
}
const fai = (azione, x = {}, o) => chiama({ azione, ...x }, o), salva = (modifiche, o) => fai('salva', { modifiche }, o), leggi = async o => (await chiama(null, o)).d.stato;
const pren = (o = {}) => ({ nome: 'Ospite Prova', canale: 'sito', sol: 'nido', dal: '2027-07-01', al: '2027-07-03', ospiti: 2, bambini: 0, stato: 'confermata', totale: 150, pagato: 0, ...o });

test('serve una sessione valida', async () => {
  for (const chi of ['', 'rondini_accesso=a.b.c', 'rondini_rinnovo=zz']) assert.equal((await chiama(null, { chi })).s, 401);
  for (const c of [{ email: 'alex@esempio.it', password: 'no' }, { email: 'nessuno@esempio.it', password: 'no' }, { email: { a: 1 }, password: 1 }]) assert.equal((await fai('entra', c, { chi: '' })).s, 400);
  const r = await fai('entra', { email: 'alex@esempio.it', password: 'password-di-prova-1' }, { chi: DI_CASA }); assert.equal(r.d.utente.ruolo, 'amministratore'); assert.ok(r.cookie.every(x => /HttpOnly; Secure; SameSite=Strict/.test(x)));
});
test('un accesso Supabase fuori elenco non entra', async () => { await acc.crea('estraneo@esempio.it', 'password-di-prova-3'); const r = await fai('entra', { email: 'estraneo@esempio.it', password: 'password-di-prova-3' }, { chi: '' }); assert.equal(r.s, 403); assert.equal(r.c, ''); });
test('sessione scaduta: si rinnova da sola', async () => { acc.scadi(); const r = await chiama(null); assert.equal(r.s, 200); assert.match(r.c, /rondini_accesso=a/); alex = `${r.c}; ${DI_CASA}`; });
test('scritture solo dal nostro sito', async () => { for (const origin of ['https://altro.it', 'https://esempio.it.altro.it', null]) assert.equal((await salva({ pren: { xaaaa1: pren() } }, { origin })).s, 403); assert.equal((await leggi()).pren.length, 0); });
test('salva, rilegge, non rimanda se uguale', async () => {
  const { s, d } = await salva({ pren: { xaaaa1: pren({ extra: 'no', note: "<b> '; drop table" }) }, fare: { xffff1: { testo: 'Pulire', chi: 'Graziella', quando: '2027-07-03', fatto: false, pren: 'xaaaa1' } }, sito: { home: { titolo: 'T', testo: 'x', foto: '' } } });
  assert.equal(s, 200); assert.deepEqual(d.stato.pren[0], { id: 'xaaaa1', ...pren({ note: "<b> '; drop table" }), paese: '', tel: '', email: '', schedina: false });
  assert.deepEqual(d.stato.fare[0], { id: 'xffff1', testo: 'Pulire', chi: 'Graziella', quando: '2027-07-03', fatto: false, pren: 'xaaaa1' }); assert.equal(d.stato.sito.home.titolo, 'T'); assert.deepEqual(d.gente, ['Alex']);
  assert.equal((await chiama(null, { q: `?versione=${d.versione}` })).d.uguale, true);
});
test('niente doppie prenotazioni, appartamento compreso', async () => {
  const r = await salva({ pren: { xbbbb1: pren({ sol: 'app', dal: '2027-07-02', al: '2027-07-05', ospiti: 5 }) }, spese: { xspes1: { data: '2027-01-01', cat: 'Altro', desc: 'Non deve restare', importo: 1 } } }); assert.equal(r.s, 409); assert.equal(r.d.errore, 'Date già occupate da Ospite Prova'); assert.equal((await leggi()).spese.length, 0);
  assert.equal((await salva({ pren: { xbbbb2: pren({ dal: '2027-07-03', al: '2027-07-05' }) } })).s, 200); assert.equal((await salva({ pren: { xbbbb3: pren({ sol: 'volo' }) } })).s, 200); assert.equal((await salva({ pren: { xbbbb4: pren({ stato: 'richiesta' }) } })).s, 200);
  // scambio di date tra due soggiorni in un colpo solo
  assert.equal((await salva({ pren: { xaaaa1: pren({ dal: '2027-07-03', al: '2027-07-05' }), xbbbb2: pren() } })).s, 200);
  await assert.rejects(pool.query("insert into gestionale.prenotazioni (id, nome, canale, sol, dal, al, ospiti, stato) values ('xzzzz1', 'z', 'sito', 'due', '2027-07-01', '2027-07-02', 2, 'confermata')"), /volo_libero|nido_libero/);
});
test('salvataggi contemporanei', async () => {
  const x = i => salva({ pren: { [`xcccc${i}`]: pren({ dal: '2027-08-01', al: '2027-08-04' }) } }); assert.deepEqual((await Promise.all([x(1), x(2)])).map(r => r.s).sort(), [200, 409]);
  const r = await Promise.all([1, 2, 3, 4, 5, 6].map(i => salva({ spese: { [`xdddd${i}`]: { data: '2027-05-01', cat: 'Altro', desc: `Spesa ${i}`, importo: i + .5 } } }))); assert.ok(r.every(y => y.s === 200)); assert.equal((await leggi()).spese.length, 6);
  await salva({ spese: { xdddd1: null } }); assert.equal((await leggi()).spese.length, 5);
});
test('dati sbagliati rifiutati', async () => {
  const casi = [[], 'x', null, { altro: {} }, { pren: { x__: pren() } }, { pren: { xeeee1: pren({ dal: '2027-02-30' }) } }, { pren: { xeeee1: pren({ al: '2027-07-01' }) } }, { pren: { xeeee1: pren({ ospiti: 9 }) } }, { pren: { xeeee1: pren({ canale: 'x' }) } }, { pren: { xeeee1: pren({ totale: '1' }) } }, { pren: { xeeee1: pren({ nome: ' ' }) } }, { sito: { home: { titolo: '', testo: '', foto: 'data:image/svg+xml;base64,AAAA' } } }, { sito: { toString: 1 } }, { imp: { tassa: 1 } }, { widget: [{ id: 'x', l: 4, on: true }] }];
  for (const c of casi) assert.equal((await salva(c)).s, 400, JSON.stringify(c)); assert.equal((await chiama('non json')).s, 400); assert.equal((await chiama('{"azione":"constructor"}')).s, 400); assert.equal((await chiama('x'.repeat(6_000_001))).s, 413);
});
test('invito, password, ruoli, sospensione', async () => {
  const n = await fai('persona-nuova', { nome: 'Graziella', email: 'Graziella@esempio.it', ruolo: 'collaboratore' }), gettone = n.d.link.split('=')[1], g = n.d.persone[1]; assert.equal(g.entrata, false); assert.ok(!JSON.stringify((await pool.query('select * from gestionale.inviti')).rows).includes(gettone));
  assert.equal((await fai('persona-nuova', { nome: 'B', email: 'graziella@esempio.it', ruolo: 'collaboratore' })).s, 400);
  assert.equal((await fai('invito', { gettone }, { chi: '' })).d.nome, 'Graziella'); assert.equal((await fai('invito', { gettone: 'a'.repeat(43) }, { chi: '' })).s, 404); assert.equal((await fai('scegli', { gettone, password: 'corta' }, { chi: '' })).s, 400);
  const e = await fai('scegli', { gettone, password: 'password-graziella' }, { chi: '' }), chi = e.c; assert.equal(e.d.utente.nome, 'Graziella'); assert.equal((await fai('scegli', { gettone, password: 'password-graziella' }, { chi: '' })).s, 404);
  for (const [a, x] of [['persone'], ['persona-nuova', { nome: 'C', email: 'c@esempio.it', ruolo: 'amministratore' }], ['persona-link', { id: g.id }], ['persona-cambia', { id: g.id, nome: 'G', ruolo: 'amministratore', attiva: true }], ['persona-elimina', { id: g.id }]]) assert.equal((await fai(a, x, { chi })).s, 403, a);
  // widget personali
  await salva({ widget: [{ id: 'fare', l: 4, on: true }] }, { chi }); assert.equal((await leggi({ chi })).widget.length, 1); assert.equal((await leggi()).widget, null);
  await salva({ widget: [{ id: 'cielo', l: 6, on: true, c: 'mare' }] }, { chi }); assert.equal((await leggi({ chi })).widget[0].c, 'mare'); assert.equal((await salva({ widget: [{ id: 'cielo', l: 6, on: true, c: 'url(x)' }] }, { chi })).s, 400);
  // password dimenticata: il nuovo link chiude le vecchie sessioni
  const l = (await fai('persona-link', { id: g.id })).d.link.split('=')[1], nuova = await fai('scegli', { gettone: l, password: 'password-nuova-g' }, { chi: '' }); assert.equal((await chiama(null, { chi })).s, 401); assert.equal((await chiama(null, { chi: nuova.c })).s, 200);
  assert.equal((await fai('password', { attuale: 'sbagliata', nuova: 'password-ancora' }, { chi: nuova.c })).s, 400); const p = await fai('password', { attuale: 'password-nuova-g', nuova: 'password-ancora' }, { chi: nuova.c }); assert.equal(p.s, 200);
  const io = (await fai('persone')).d.persone[0]; assert.ok(io.io); assert.equal((await fai('persona-elimina', { id: io.id })).s, 400); assert.equal((await fai('persona-cambia', { id: io.id, nome: 'Alex', ruolo: 'collaboratore', attiva: true })).s, 400);
  await assert.rejects(db('g_persona_elimina', { p_id: io.id }), /almeno un amministratore/);
  assert.equal((await fai('persona-cambia', { id: g.id, nome: 'Graziella', ruolo: 'collaboratore', attiva: false })).s, 200); assert.equal((await chiama(null, { chi: p.c })).s, 403); assert.equal((await fai('persona-link', { id: g.id })).s, 400);
  assert.equal((await fai('persona-elimina', { id: g.id })).d.persone.length, 1); assert.equal((await pool.query("select 1 from auth.users where email like 'graz%'")).rowCount, 0);
});
test('copia del giorno', async () => { assert.equal((await pool.query('select * from gestionale.copie')).rowCount, 1); });
test('chi non passa dalla funzione non vede niente', async () => {
  for (const r of ['anon', 'authenticated']) for (const q of ['select public.g_persone()', 'select public.g_dati()', 'select * from gestionale.prenotazioni', "select public.g_invito('x')"]) { const c = await pool.connect(); await c.query(`set role ${r}`); await assert.rejects(c.query(q), /permission denied/, `${r}: ${q}`); await c.query('reset role'); c.release(); }
});
test('il gestionale risponde al dominio nuovo, al vecchio e alle anteprime', async () => {
  const { readFile } = await import('node:fs/promises'), t = await readFile(new URL('../supabase/functions/gestionale/index.ts', import.meta.url), 'utf8'), o = new RegExp(t.match(/origini: \/(.+)\/ \}/)[1]);
  for (const u of ['https://ilterrazzodellerondini.it', 'https://www.ilterrazzodellerondini.it', 'https://terrazzo-delle-rondini.netlify.app', 'https://deploy-preview-7--terrazzo-delle-rondini.netlify.app']) assert.ok(o.test(u), u);
  for (const u of ['http://ilterrazzodellerondini.it', 'https://ilterrazzodellerondini.it.altro.it', 'https://finto-ilterrazzodellerondini.it', 'https://ilterrazzodellerondiniXit', '']) assert.ok(!o.test(u), u);
});
