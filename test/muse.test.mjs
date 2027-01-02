import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { crea } from '../supabase/functions/gestionale/servizio.mjs';
import { DI_CASA, accessiFinti, database, primo } from './finta.mjs';

const SITO = 'https://esempio.it'; let db, pool, api, alex, chiave, n = 0;
before(async () => { ({ db, pool } = await database('rondini_muse')); const accessi = accessiFinti(pool); await primo(db, accessi); api = crea({ accessi, db, origini: /^https:\/\/esempio\.it$/ }); alex = DI_CASA; alex = (await fai('entra', { email: 'alex@esempio.it', password: 'password-di-prova-1' })).c; });
after(() => pool.end());
async function fai(azione, x = {}) { const r = await api(new Request(SITO + '/api/gestionale', { method: 'POST', headers: { origin: SITO, ...(alex && { cookie: alex }) }, body: JSON.stringify({ azione, ...x }) })); return { s: r.status, d: await r.json(), c: r.headers.getSetCookie().map(y => y.split(';')[0]).join('; ') }; }
const leggi = async () => (await (await api(new Request(SITO + '/api/gestionale', { headers: { cookie: alex } }))).json());
const posta = (corpo, h = {}, k = chiave) => api(new Request(SITO + '/api/gestionale?muse=1', { method: 'POST', headers: { 'content-type': 'application/json', ...(k && { authorization: `Bearer ${k}` }), ...h }, body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }));
const rpc = async (method, params, h) => { const r = await posta({ jsonrpc: '2.0', id: ++n, method, params }, h); return { s: r.status, ...await r.json() }; };
const usa = async (name, a = {}) => { const { result: r } = await rpc('tools/call', { name, arguments: a }); return { ko: r.isError, t: r.content[0].text, d: r.structuredContent }; };
const permessi = (modo = 'fa', documenti = false, o = {}) => fai('muse-salva', { modo, documenti, ...o });
const NUOVA = { nome: 'Rita Neri', soluzione: 'nido', arrivo: '2028-07-01', partenza: '2028-07-04', ospiti: 2, canale: 'telefono' };

test('senza la chiave giusta non si entra', async () => {
  for (const k of ['', 'rondini_' + 'a'.repeat(43), 'x']) assert.equal((await posta({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, {}, k)).status, 401);
  const base = { sito: { prezzi: { c2: [50, 60, 75], c3: [70, 80, 95], c4: [85, 100, 115], app: [90, 120, 160] }, home: { titolo: 'Casa', testo: 'Testo', foto: '' }, rondi: [{ q: 'Cani?', a: 'Sì' }] }, imp: { comm: { airbnb: 15 }, canali: [{ id: 'sito', nome: 'Sito', col: 'verde' }, { id: 'airbnb', nome: 'Airbnb', col: 'corallo' }, { id: 'telefono', nome: 'Telefono', col: 'oro' }] } };
  const r = await permessi('fa', false, { nuova: true, base }); chiave = r.d.chiave; assert.match(chiave, /^rondini_[\w-]{43}$/); assert.equal(r.d.muse.chiave.modo, 'fa');
  assert.ok(!JSON.stringify((await pool.query('select * from gestionale.muse_chiave')).rows).includes(chiave)); assert.equal((await leggi()).stato.sito.home.titolo, 'Casa');
  assert.equal((await posta({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { origin: 'https://altro.it' })).status, 403); assert.equal((await api(new Request(SITO + '/api/gestionale?muse=1'))).status, 405);
});
test('protocollo MCP, vecchio e nuovo', async () => {
  const i = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } }); assert.equal(i.result.protocolVersion, '2025-06-18'); assert.equal((await posta({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  const t = (await rpc('tools/list')).result.tools; assert.ok(t.length > 20); assert.ok(t.every(x => x.inputSchema.type === 'object' && x.description)); assert.equal((await rpc('boh')).error.code, -32601);
  const meta = { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} } }, h = m => ({ 'mcp-protocol-version': '2026-07-28', 'mcp-method': m });
  const d = await rpc('server/discover', meta, h('server/discover')); assert.equal(d.result.resultType, 'complete'); assert.ok(d.result.supportedVersions.includes('2026-07-28'));
  const s = await rpc('tools/call', { name: 'riepilogo', arguments: {}, ...meta }, { ...h('tools/call'), 'mcp-name': 'riepilogo' }); assert.equal(s.result.isError, false);
  const k = await rpc('tools/call', { name: 'riepilogo', arguments: {}, ...meta }, { ...h('tools/call'), 'mcp-name': 'altro' }); assert.equal(k.s, 400); assert.equal(k.error.code, -32020); assert.equal((await posta('{')).status, 400);
});
test('accesso completo: le modifiche valgono subito e si possono annullare', async () => {
  const r = await usa('prenotazione_nuova', NUOVA); assert.equal(r.ko, false, r.t); let s = (await leggi()).stato; assert.equal(s.pren[0].totale, 225); assert.equal(s.fare.length, 3);
  assert.match((await usa('prenotazione_nuova', { ...NUOVA, soluzione: 'app' })).t, /Date non libere/); const id = s.pren[0].id;
  assert.equal((await usa('prenotazione_modifica', { id, pagato: 100, aggiungi_nota: 'Arriva tardi' })).ko, false); s = (await leggi()).stato; assert.equal(s.pren[0].pagato, 100); assert.equal(s.pren[0].note, 'Arriva tardi');
  const m = (await fai('muse')).d.muse, riga = m.registro.find(x => /pagato da 0 € a 100 €/.test(x.testo)); assert.equal(riga.esito, 'fatto'); assert.equal((await fai('muse-torna', { id: riga.id })).s, 200); assert.equal((await leggi()).stato.pren[0].pagato, 0);
  assert.equal((await fai('muse-torna', { id: riga.id })).s, 400);
  // Se nel frattempo qualcuno ha cambiato la stessa prenotazione, non si torna indietro alla cieca
  const prima = m.registro.find(x => /^Nuova prenotazione/.test(x.testo)); await usa('prenotazione_modifica', { id, totale: 230 }); assert.equal((await fai('muse-torna', { id: prima.id })).s, 400); assert.equal((await leggi()).stato.pren.length, 1);
  assert.equal((await usa('prenotazione_annulla', { id })).ko, false); assert.equal((await leggi()).stato.pren[0].stato, 'annullata'); assert.equal((await usa('elimina', { id })).ko, false); assert.equal((await leggi()).stato.pren.length, 0);
});
test('guadagni, spese e conti senza contare due volte', async () => {
  assert.equal((await usa('prenotazione_nuova', { ...NUOVA, canale: 'airbnb', totale: 200 })).ko, false); assert.equal((await usa('guadagno_nuovo', { motivazione: 'Rimborso caldaia', importo: 50, data: '2028-07-10', categoria: 'Rimborso' })).ko, false); assert.equal((await usa('spesa_nuova', { motivazione: 'Lavanderia', importo: 20.5, data: '2028-07-11', categoria: 'Pulizie e lavanderia' })).ko, false);
  assert.equal((await usa('spesa_nuova', { motivazione: 'Lavanderia', importo: 20.5, data: '2028-07-11', categoria: 'Pulizie e lavanderia' })).ko, true);
  const c = (await usa('conti', { anno: 2028, mese: 7 })).d; assert.deepEqual([c.entrate, c.da_prenotazioni, c.altri_guadagni, c.commissioni, c.spese, c.resta], [250, 200, 50, 30, 20.5, 199.5]);
  const g = (await usa('movimenti', { dal: '2028-01-01' })).d.guadagni[0]; assert.equal((await usa('movimento_modifica', { id: g.id, importo: 60, motivazione: 'Rimborso caldaia e tubi' })).ko, false); assert.equal((await leggi()).stato.guadagni[0].importo, 60); assert.equal((await usa('elimina', { id: g.id })).ko, false); assert.equal((await leggi()).stato.guadagni.length, 0);
});
test('commissioni e voci dentro guadagni e spese', async () => {
  const c = { motivazione: 'Gruppo', importo: 400, data: '2028-09-10', categoria: 'Altro', voci: [{ nome: 'Commissione Airbnb', percentuale: 15.5 }, { nome: 'Modello 730', importo: 20 }] }; assert.equal((await usa('guadagno_nuovo', c)).ko, false); assert.equal((await usa('spesa_nuova', { ...c, motivazione: 'Bolletta', importo: 100 })).ko, false);
  let m = (await usa('movimenti', { dal: '2028-09-01' })).d; assert.equal(m.guadagni[0].importo, 400); assert.equal(m.guadagni[0].netto, 318); assert.deepEqual(m.guadagni[0].voci, [{ nome: 'Commissione Airbnb', percentuale: 15.5, importo: 62 }, { nome: 'Modello 730', importo: 20 }]); assert.equal(m.spese[0].totale, 135.5);
  const id = m.guadagni[0].id; assert.equal((await usa('movimento_modifica', { id, importo: 200 })).ko, false); assert.ok((await fai('muse')).d.muse.registro.some(x => /15,5% 31 €/.test(x.testo))); m = (await usa('movimenti', { dal: '2028-09-01' })).d; assert.equal(m.guadagni[0].netto, 149); assert.equal((await usa('conti', { anno: 2028, mese: 9 })).d.altri_guadagni, 149);
  for (const voci of [[{ nome: 'x' }], [{ nome: 'x', percentuale: 101 }], [{ nome: 'x', importo: 900 }], [{ percentuale: 3 }], [{ nome: 'x', importo: 1, altro: 1 }], ['x'], 'x']) assert.equal((await usa('guadagno_nuovo', { ...c, motivazione: 'No', voci })).ko, true, JSON.stringify(voci));
  assert.equal((await usa('movimento_modifica', { id, voci: [] })).ko, false); assert.equal((await leggi()).stato.guadagni[0].importo, 200); for (const x of [...m.guadagni, ...m.spese]) await usa('elimina', { id: x.id });
});
test('sito, attività, canali, stanze e cose da fare', async () => {
  for (const [s, a] of [['sito_testo', { pagina: 'home', titolo: 'Nuovo' }], ['sito_prezzi', { c2: [55, 65, 80] }], ['sito_risposta', { domanda: 'Gatti?', risposta: 'Sì' }], ['attivita_modifica', { voce: 'cir', valore: 'ABC' }], ['attivita_modifica', { voce: 'Idraulico', valore: '333' }], ['canale_salva', { nome: 'Vrbo', commissione: 8 }], ['stanza_stato', { stanza: 'volo', stato: 'pulire' }], ['cosa_da_fare_nuova', { testo: 'Comprare lampadine', quando: '2028-01-02', chi: 'Alex' }], ['chiudi_date', { soluzione: 'volo', dal: '2028-10-01', al: '2028-10-05', motivo: 'Lavori' }]]) { const r = await usa(s, a); assert.equal(r.ko, false, `${s}: ${r.t}`); }
  const s = (await leggi()).stato; assert.equal(s.sito.home.titolo, 'Nuovo'); assert.equal(s.online.home, undefined); assert.equal(s.sito.rondi.length, 2); assert.deepEqual(s.imp.attivita.altro, [{ n: 'Idraulico', v: '333' }]); assert.equal(s.imp.comm[s.imp.canali.at(-1).id], 8); assert.equal(s.stato.volo, 'pulire');
  const f = s.fare.find(x => x.testo === 'Comprare lampadine'); assert.equal((await usa('cosa_da_fare_modifica', { id: f.id, fatta: true })).ko, false); assert.equal((await usa('sito_pubblica')).ko, false); assert.equal((await leggi()).stato.online.home.titolo, 'Nuovo');
});
test('i documenti degli ospiti solo con l\'interruttore acceso', async () => {
  const b = (await leggi()).stato.pren.find(x => x.stato === 'confermata'); let r = (await usa('check_in', { id: b.id })).d; assert.match(r.link_per_l_ospite, /\/checkin\/#[\w-]{43}$/);
  await pool.query(`update gestionale.arrivi set ospiti = '[{"cognome":"NERI","doc":{"numero":"AB123"}}]', inviato = now() where pren = $1`, [b.id]);
  for (const s of ['check_in', 'riepilogo', 'prenotazioni', 'attivita', 'sito']) assert.ok(!(await usa(s, s === 'check_in' ? { id: b.id } : s === 'prenotazioni' ? { dal: '2028-01-01' } : {})).t.includes('AB123'), s);
  await permessi('fa', true); assert.equal((await usa('check_in', { id: b.id })).d.ospiti[0].doc.numero, 'AB123'); await permessi('fa', false); assert.ok(!(await usa('check_in', { id: b.id })).t.includes('AB123'));
});
test('con la conferma, le modifiche aspettano un sì', async () => {
  await permessi('chiede'); const a = { ...NUOVA, arrivo: '2028-08-01', partenza: '2028-08-03' }, r = await usa('prenotazione_nuova', a); assert.equal(r.d.esito, 'da_approvare'); assert.equal((await usa('prenotazione_nuova', a)).d.proposta, r.d.proposta); let l = await leggi(); assert.equal(l.muse, 1); assert.ok(!l.stato.pren.some(b => b.dal === a.arrivo));
  const due = await Promise.all([1, 2].map(() => fai('muse-decidi', { id: r.d.proposta, si: true }))); assert.deepEqual(due.map(x => x.s).sort(), [200, 400]); l = await leggi(); assert.equal(l.muse, 0); assert.equal(l.stato.pren.filter(b => b.dal === a.arrivo).length, 1); assert.equal((await usa('esito_proposta', { id: r.d.proposta })).d.esito, 'fatto');
  const no = (await usa('spesa_nuova', { motivazione: 'Vino', importo: 9, data: '2028-08-01', categoria: 'Altro' })).d.proposta; assert.equal((await fai('muse-decidi', { id: no, si: false })).s, 200); assert.ok(!(await leggi()).stato.spese.some(x => x.desc === 'Vino'));
});
test('sola lettura, argomenti sbagliati, chiave spenta', async () => {
  await permessi('guarda'); assert.ok(!(await rpc('tools/list')).result.tools.some(t => t.name === 'elimina')); assert.match((await usa('stanza_stato', { stanza: 'volo', stato: 'ok' })).t, /solo leggere/); await permessi('fa');
  for (const [s, a] of [['stanza_stato', { stanza: 'cantina', stato: 'ok' }], ['spesa_nuova', { motivazione: 'x', importo: '5', data: '2028-01-01', categoria: 'Altro' }], ['conti', {}], ['riepilogo', { extra: 1 }], ['prenotazione_annulla', { id: 'xzzzz9' }], ['constructor', {}], ['cosa_da_fare_nuova', { testo: 'x', quando: '2028-02-31' }], ['sito_prezzi', { c2: [0, 1, 2] }]]) assert.equal((await usa(s, a)).ko, true, s);
  const c = (await permessi('fa', false, { nuova: true })).d.chiave; assert.equal((await posta({ jsonrpc: '2.0', id: 1, method: 'ping' })).status, 401); chiave = c; assert.equal((await posta({ jsonrpc: '2.0', id: 1, method: 'ping' })).status, 200);
  await pool.query("insert into gestionale.muse_registro (strumento, esito) select 'riepilogo', 'letto' from generate_series(1, 60)"); assert.equal((await posta({ jsonrpc: '2.0', id: 1, method: 'ping' })).status, 429); await pool.query('delete from gestionale.muse_registro');
  assert.equal((await fai('muse-togli')).d.muse.chiave, null); assert.equal((await posta({ jsonrpc: '2.0', id: 1, method: 'ping' })).status, 401);
});
