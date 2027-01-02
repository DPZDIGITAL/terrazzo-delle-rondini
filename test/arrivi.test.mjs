import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { crea } from '../supabase/functions/gestionale/servizio.mjs';
import { DI_CASA, accessiFinti, database, primo } from './finta.mjs';

const SITO = 'https://esempio.it', g = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), it = d => d.split('-').reverse().join('/'); let db, pool, api, alex, gettone;
before(async () => {
  ({ db, pool } = await database('rondini_arrivi')); const acc = accessiFinti(pool); await primo(db, acc); api = crea({ accessi: acc, db, origini: /^https:\/\/esempio\.it$/ });
  assert.equal(await db('g_luoghi_importa', { p_testo: "Codice,Descrizione,Provincia,DataFineVal\r\n411109016,LAPEDONA,FM,\r\n408040012,FORLI',FC,\r\n401001501,LAPEDAIA,TO,31/12/1983 00:00:00\r\n", p_stato: false }), 3);
  await db('g_luoghi_importa', { p_testo: 'Codice,Descrizione,Provincia,DataFineVal\r\n100000100,ITALIA,ES,\r\n100000216,GERMANIA,ES,\r\n', p_stato: true });
  alex = (await fai('entra', { email: 'alex@esempio.it', password: 'password-di-prova-1' }, DI_CASA)).c;
  await fai('salva', { modifiche: { pren: { xaaaa1: { nome: 'Karl Prova', canale: 'sito', sol: 'nido', dal: g(0), al: g(3), ospiti: 2, stato: 'confermata', totale: 100 }, xaaaa2: { nome: 'In attesa', canale: 'sito', sol: 'volo', dal: g(0), al: g(3), ospiti: 2, stato: 'richiesta' } } } });
});
after(() => pool.end());
async function fai(azione, x = {}, chi = alex) {
  const r = await api(new Request(SITO + '/api/gestionale', { method: 'POST', headers: { origin: SITO, ...(chi && { cookie: chi }) }, body: JSON.stringify({ azione, ...x }) })), c = r.headers.getSetCookie().map(y => y.split(';')[0]).join('; '); return { s: r.status, d: await r.json(), c };
}
const IT = '100000100', DE = '100000216';
const karl = { cognome: 'Müller', nome: 'Karl', sesso: '1', nato: '1980-02-03', natoStato: DE, natoA: '411109016', cittadinanza: DE, resStato: DE, docTipo: 'PASOR', docNumero: 'c01 x-234', docLuogo: DE };
const anna = { cognome: "D'Angelò", nome: 'Anna', sesso: '2', nato: '1982-10-11', natoStato: IT, natoA: '401001501', cittadinanza: IT, resStato: IT, resA: '411109016', docTipo: 'PASOR', docNumero: 'NON SERVE' };
const invia = (o = {}) => fai('arrivo-invia', { gettone, ospiti: [karl, anna], insieme: 'famiglia', ora: '15:30', motivo: 'Balneare', mezzo: 'Auto', consenso: true, ...o }, '');

test('il link nasce solo per le confermate, serve entrare, e mostra poco', async () => {
  assert.equal((await fai('arrivo-apri', { id: 'xaaaa1' }, '')).s, 401); assert.equal((await fai('arrivo-apri', { id: 'xaaaa2' })).s, 400);
  gettone = (await fai('arrivo-apri', { id: 'xaaaa1' })).d.gettone; assert.equal((await fai('arrivo-apri', { id: 'xaaaa1' })).d.gettone, gettone);
  const a = (await fai('arrivo', { gettone }, '')).d; assert.equal(a.nome, 'Karl'); assert.equal(a.max, 4); assert.equal(a.stati.length, 2); assert.equal(JSON.stringify(a).includes('Prova'), false);
  assert.equal((await fai('arrivo', { gettone: gettone.slice(0, -1) + '!' }, '')).s, 404); assert.equal((await fai('luoghi', { gettone: 'x'.repeat(43), cerca: 'la' }, '')).s, 404);
});
test('cerca i comuni, prima quelli attuali', async () => {
  const l = (await fai('luoghi', { gettone, cerca: 'laped' }, '')).d.luoghi; assert.deepEqual(l.map(x => x.n), ['LAPEDONA', 'LAPEDAIA']); assert.equal(l[1].f, 1983);
  assert.equal((await fai('luoghi', { gettone, cerca: 'Forlì' }, '')).d.luoghi[0].c, '408040012'); assert.equal((await fai('luoghi', { gettone, cerca: '%' }, '')).d.luoghi.length, 0);
});
test('rifiuta i dati incompleti', async () => {
  for (const [o, m] of [[{ ospiti: [] }, /da 1 a 4/], [{ ospiti: Array(5).fill(anna) }, /da 1 a 4/], [{ consenso: false }, /informativa/], [{ ospiti: [{ ...karl, docNumero: '' }] }, /numero/], [{ ospiti: [{ ...karl, docLuogo: IT }] }, /rilasciato/], [{ ospiti: [{ ...karl, nato: '2999-01-01' }] }, /nascita/], [{ ospiti: [karl, { ...anna, resA: '401001501' }] }, /residenza/], [{ ospiti: [{ ...karl, cognome: '李' }] }, /latine/], [{ ospiti: [null] }, /validi/]]) { const r = await invia(o); assert.equal(r.s, 400); assert.match(r.d.errore, m); }
});
test('file della Questura: 168 caratteri, campi al posto giusto', async () => {
  assert.deepEqual((await invia()).d, { ok: true, ospiti: 2 }); const s = (await fai('arrivo-questura', { id: 'xaaaa1' })).d.testo.split('\r\n'); assert.deepEqual(s.map(x => x.length), [168, 168]);
  const c = (r, a, b) => r.slice(a, b + 1); assert.equal(c(s[0], 0, 13), `17${it(g(0))}03`); assert.equal(c(s[0], 14, 63).trim(), 'MULLER'); assert.equal(c(s[0], 94, 104), '103/02/1980'); assert.equal(c(s[0], 105, 115).trim(), ''); assert.equal(c(s[0], 116, 133), DE + DE); assert.equal(c(s[0], 134, 167), 'PASOR' + 'C01X234'.padEnd(20) + DE);
  assert.equal(c(s[1], 0, 1), '19'); assert.equal(c(s[1], 14, 63).trim(), "D'ANGELO"); assert.equal(c(s[1], 105, 124), '401001501TO' + IT); assert.equal(c(s[1], 134, 167), ' '.repeat(34));
});
test('file della Regione: 328 caratteri e sigle stabili', async () => {
  const mese = g(0).slice(0, 7); assert.match((await fai('arrivi-regione', { mese })).d.errore, /Attività/); await fai('salva', { modifiche: { imp: { attivita: { ross: 'M00123', camere: '2', letti: '8', altro: [] } } } });
  const r = (await fai('arrivi-regione', { mese })).d, s = r.testo.split('\r\n'); assert.equal(r.nome, `M00123_${mese}.txt`); assert.equal(r.ospiti, 2); assert.deepEqual(r.mancano, []); assert.deepEqual(s.map(x => x.length), [328, 328]);
  assert.equal(s[0].slice(236, 246), it(g(3))); assert.equal(s[0].slice(246, 276).trim(), 'Balneare'); assert.equal(s[0].slice(306, 316), '0010020008'); assert.equal(s[1].slice(306, 317).trim(), ''); assert.equal(s[1].slice(132, 152), '411109016FM' + IT); assert.match(s[0].slice(317), /^[0-9A-Z]{9}01$/); assert.equal(s[1].slice(317, 326), s[0].slice(317, 326)); assert.equal((await fai('arrivi-regione', { mese })).d.testo, r.testo);
});
test('i dati degli ospiti non viaggiano con il resto; dopo la Questura non si cambiano; poi si cancellano', async () => {
  const d = (await fai('salva', { modifiche: {} })).d.stato; assert.equal(d.pren.find(x => x.id === 'xaaaa1').arr, true); assert.equal(JSON.stringify(d).includes('MULLER'), false);
  await pool.query("update gestionale.prenotazioni set schedina = true where id = 'xaaaa1'"); assert.match((await invia()).d.errore, /già stata fatta/);
  await db('g_arrivi_pulizia', {}); assert.equal((await pool.query('select count(*)::int n from gestionale.arrivi')).rows[0].n, 1);
  await pool.query(`update gestionale.prenotazioni set dal = '${g(-60)}', al = '${g(-46)}' where id = 'xaaaa1'`); assert.equal((await fai('arrivo', { gettone }, '')).s, 404); await db('g_arrivi_pulizia', {}); assert.equal((await pool.query('select count(*)::int n from gestionale.arrivi')).rows[0].n, 0);
});
test('il sito vede solo quello che è stato pubblicato', async () => {
  const sito = async q => api(new Request(`${SITO}/api/gestionale?${q}`)), prezzi = { c2: [51, 61, 76], c3: [70, 80, 95], c4: [85, 100, 115], app: [90, 120, 160] }, foto = 'data:image/png;base64,iVBORw0KGgo=';
  await fai('salva', { modifiche: { sito: { prezzi, home: { titolo: 'Nuovo', testo: 't', foto } } } }); assert.deepEqual(await (await sito('sito=1')).json(), {}); assert.equal(await db('g_prezzi', {}), null);
  assert.equal((await fai('pubblica', {}, '')).s, 401); const d = (await fai('pubblica')).d.stato; assert.deepEqual(d.online.prezzi, prezzi);
  const s = await (await sito('sito=1')).json(); assert.deepEqual(s.prezzi, prezzi); assert.match(s.home.foto, /^[0-9a-f]{10}$/); assert.deepEqual(await db('g_prezzi', {}), prezzi); assert.deepEqual(Object.keys(s).sort(), ['home', 'prezzi']);
  const f = await sito('foto=home'); assert.equal(f.headers.get('content-type'), 'image/png'); assert.equal((await f.arrayBuffer()).byteLength, 8); assert.equal((await sito('foto=imp')).status, 404);
});
