import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { crea } from '../supabase/functions/gestionale/servizio.mjs';
import { accessiFinti, database } from './finta.mjs';

let db, pool, oggi; const piu = n => new Date(Date.parse(oggi) + n * 864e5).toISOString().slice(0, 10);
before(async () => { ({ db, pool } = await database('rondini_occupato')); oggi = (await pool.query("select (now() at time zone 'Europe/Rome')::date::text as d")).rows[0].d; });
after(() => pool.end());
const metti = (id, sol, dal, al, stato) => pool.query("insert into gestionale.prenotazioni (id, nome, tel, canale, sol, dal, al, ospiti, stato) values ($1, 'Nome Segreto', '333', 'sito', $2, $3, $4, 2, $5)", [id, sol, piu(dal), piu(al), stato]);
const guarda = async (altro = {}) => { const r = await crea({ accessi: accessiFinti(pool), db, origini: /^$/, ...altro })(new Request('https://esempio.it/api/gestionale?occupato=1')); return { s: r.status, h: r.headers, t: await r.text() }; };

test('archivio vuoto: tutto libero', async () => assert.deepEqual(JSON.parse((await guarda()).t), { app: [], nido: [], volo: [] }));
test('solo date, con i blocchi incrociati', async () => {
  await metti('xocca1', 'nido', -2, 2, 'confermata'); await metti('xocca2', 'nido', 2, 4, 'chiuso'); await metti('xocca3', 'volo', 10, 12, 'confermata'); await metti('xocca4', 'app', 20, 22, 'confermata'); await metti('xocca5', 'due', 30, 31, 'confermata');
  await metti('xocca6', 'app', 40, 42, 'richiesta'); await metti('xocca7', 'app', 50, 52, 'annullata'); await metti('xocca8', 'app', -5, -2, 'confermata'); await metti('xocca9', 'app', 800, 802, 'confermata');
  const r = await guarda(), g = (...l) => l.map(([a, b]) => [piu(a), piu(b)]); assert.equal(r.s, 200); assert.equal(r.h.get('cache-control'), 'public, max-age=60'); assert.doesNotMatch(r.t, /Segreto|333|xocc/);
  assert.deepEqual(JSON.parse(r.t), { nido: g([0, 4], [20, 22], [30, 31]), volo: g([10, 12], [20, 22], [30, 31]), app: g([0, 4], [10, 12], [20, 22], [30, 31]) });
});
test('un portale fermo non blocca la risposta, e si rilegge al massimo ogni 14 minuti', async () => {
  await db('g_calendario_salva', { p_id: null, p_canale: 'airbnb', p_sol: 'app', p_url: 'https://www.airbnb.it/calendar/ical/1.ics', p_gettone: 'g'.repeat(43) }); let n = 0;
  const altro = { attesa: 50, prendi: () => { n++; return new Promise(() => {}); } }, t = Date.now(); assert.equal((await guarda(altro)).s, 200); assert.equal((await guarda(altro)).s, 200); assert.equal(n, 1); assert.ok(Date.now() - t < 2000);
});
test('chi è fuori non può chiamare la funzione SQL', async () => { for (const r of ['anon', 'authenticated']) assert.equal((await pool.query(`select has_function_privilege('${r}', 'public.g_occupato()', 'execute') as x`)).rows[0].x, false); });
