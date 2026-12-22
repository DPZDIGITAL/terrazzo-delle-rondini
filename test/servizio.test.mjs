import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { crea, utenti } from '../netlify/gestionale/servizio.mjs';
import { ELENCO, finto, magazzino } from './finta.mjs';

const URLA = 'https://esempio.it/api/gestionale'; let m, f, api, giorno = '2026-06-01', alex, estraneo;
before(async () => { m = await magazzino(); f = finto(); api = crea({ identita: f.identita, magazzino: () => m.st, ammessi: () => utenti(ELENCO), oggi: () => giorno }); alex = f.sessione('alex@esempio.it').access_token; estraneo = f.sessione('estraneo@esempio.it').access_token; });
after(() => m.ferma());
const chiama = async (corpo, { chi = alex, origin = 'https://esempio.it', q = '' } = {}) => { const r = await api(new Request(URLA + q, { method: corpo ? 'POST' : 'GET', headers: { ...(chi && { cookie: `nf_jwt=${chi}` }), ...(origin && { origin }) }, ...(corpo && { body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }) }), {}); return { s: r.status, d: await r.json() }; };
const pren = (o = {}) => ({ nome: 'Ospite Prova', canale: 'sito', sol: 'nido', dal: '2026-07-01', al: '2026-07-03', ospiti: 2, bambini: 0, stato: 'confermata', totale: 150, pagato: 0, ...o });

test('entra solo chi è in elenco, con una sessione valida', async () => {
  assert.equal((await chiama(null, { chi: null })).s, 401); assert.equal((await chiama(null, { chi: 'a.b.c' })).s, 401); assert.equal((await chiama(null, { chi: estraneo })).s, 403);
  const { s, d } = await chiama(); assert.equal(s, 200); assert.equal(d.utente.nome, 'Alex');
  const chiusa = crea({ identita: f.identita, magazzino: () => m.st, ammessi: () => utenti(undefined) }); assert.equal((await chiusa(new Request(URLA, { headers: { cookie: `nf_jwt=${alex}` } }), {})).status, 403);
});
test('iscrizioni aperte: archivio chiuso', async () => { f.stato.disable_signup = false; assert.equal((await chiama()).s, 503); f.stato.disable_signup = true; });
test('scritture solo dal nostro sito', async () => { for (const origin of ['https://altro.it', null]) assert.equal((await chiama({ pren: { xaaaa1: pren() } }, { origin })).s, 403); assert.equal((await chiama()).d.stato.pren.length, 0); });
test('salva, rilegge, non rimanda se uguale', async () => {
  const { s, d } = await chiama({ pren: { xaaaa1: pren({ extra: 'no', note: '<b>' }) } }); assert.equal(s, 200); assert.equal(d.stato.pren[0].extra, undefined);
  assert.deepEqual((await chiama(null, { q: `?versione=${encodeURIComponent(d.versione)}` })).d, { uguale: true });
});
test('niente doppie prenotazioni, appartamento compreso', async () => {
  assert.equal((await chiama({ pren: { xbbbb1: pren({ sol: 'app', dal: '2026-07-02', al: '2026-07-05', ospiti: 5 }) } })).s, 409);
  assert.equal((await chiama({ pren: { xbbbb2: pren({ dal: '2026-07-03', al: '2026-07-05' }) } })).s, 200);
  assert.equal((await chiama({ pren: { xbbbb3: pren({ sol: 'volo' }) } })).s, 200); assert.equal((await chiama({ pren: { xbbbb4: pren({ stato: 'richiesta' }) } })).s, 200);
});
test('due conferme insieme sulle stesse date: ne passa una', async () => {
  const x = i => chiama({ pren: { [`xcccc${i}`]: pren({ dal: '2026-08-01', al: '2026-08-04' }) } }); assert.deepEqual((await Promise.all([x(1), x(2)])).map(r => r.s).sort(), [200, 409]);
});
test('salvataggi contemporanei: non se ne perde nessuno', async () => {
  const r = await Promise.all([1, 2, 3, 4].map(i => chiama({ spese: { [`xdddd${i}`]: { data: '2026-05-01', cat: 'Altro', desc: `Spesa ${i}`, importo: i } } }))); assert.ok(r.every(x => x.s === 200)); assert.equal((await chiama()).d.stato.spese.length, 4);
});
test('dati sbagliati rifiutati', async () => {
  const casi = ['non json', [], { altro: {} }, { pren: { __proto__x: pren() } }, { pren: { xeeee1: pren({ dal: '2026-02-30' }) } }, { pren: { xeeee1: pren({ al: '2026-07-01' }) } }, { pren: { xeeee1: pren({ ospiti: 9 }) } }, { pren: { xeeee1: pren({ canale: 'x' }) } }, { pren: { xeeee1: pren({ totale: '1' }) } }, { pren: { xeeee1: pren({ nome: ' ' }) } }, { sito: { home: { titolo: '', testo: '', foto: 'data:image/svg+xml;base64,AAAA' } } }, { sito: { toString: 1 } }, '{"sito":{"__proto__":{}}}', { imp: { tassa: 1 } }, { widget: [{ id: 'x', l: 4, on: true }] }];
  for (const c of casi) assert.equal((await chiama(c)).s, 400, JSON.stringify(c)); assert.equal((await chiama('x'.repeat(5_000_001))).s, 413);
});
test('widget personali e copia di ogni giorno', async () => {
  await chiama({ widget: [{ id: 'fare', l: 4, on: true }] }); f.stato.utenti.get('graziella@esempio.it').ok = true; const g = f.sessione('graziella@esempio.it').access_token;
  assert.equal((await chiama()).d.stato.widget.length, 1); const altra = (await chiama(null, { chi: g })).d.stato; assert.equal(altra.widget, null); assert.equal(altra.utenti, undefined);
  giorno = '2026-09-01'; await chiama({ stato: { nido: 'pulire' } }); assert.deepEqual((await m.st.list({ prefix: 'copie/' })).blobs.map(b => b.key), ['copie/2026-09-01']);
});
