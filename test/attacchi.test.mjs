// Attacchi simulati, sempre in locale e con dati inventati. Ogni prova è una strada che qualcuno potrebbe tentare davvero.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { crea } from '../supabase/functions/gestionale/servizio.mjs';
import { indirizzo, scrivi } from '../supabase/functions/gestionale/calendari.mjs';
import { DI_CASA, accessiFinti, cassettoFinto, database, primo } from './finta.mjs';

const SITO = 'https://esempio.it', PW = 'password-di-prova-1'; let db, pool, acc, api, alex, gina, idGina;
async function fai(azione, x = {}, chi = alex, altre = {}) {
  const r = await api(new Request(SITO + '/api/gestionale', { method: azione ? 'POST' : 'GET', headers: { origin: SITO, ...(chi && { cookie: chi }), ...altre }, ...(azione && { body: JSON.stringify({ azione, ...x }) }) }));
  return { s: r.status, d: await r.json(), c: r.headers.getSetCookie().map(y => y.split(';')[0]).join('; ') };
}
before(async () => {
  ({ db, pool } = await database('rondini_attacchi')); acc = accessiFinti(pool); await primo(db, acc);
  api = crea({ accessi: acc, db, cassetto: cassettoFinto(), origini: /^https:\/\/esempio\.it$/, prendi: async () => new Response('', { status: 404 }), avvisa: async () => true });
  alex = DI_CASA; alex = (await fai('entra', { email: 'alex@esempio.it', password: PW })).c;
  const n = (await fai('persona-nuova', { nome: 'Gina', email: 'gina@esempio.it', ruolo: 'collaboratore' })).d; idGina = n.persone[1].id; gina = (await fai('scegli', { gettone: n.link.split('=')[1], password: 'password-gina-1' }, '')).c;
});
after(() => pool.end());
const PUBBLICHE = ['battito', 'richiesta', 'arrivo', 'luoghi', 'arrivo-invia', 'entra', 'invito', 'scegli', 'esci', 'email-esito', 'posta-coda', 'avviso-prendi', 'avviso-inviato', 'risposta'];
const SOLO_CAPI = ['muse-salva', 'muse-togli', 'saluti-auto', 'documenti', 'documento-nuovo', 'documento-apri', 'documento-elimina', 'persone', 'persona-nuova', 'persona-link', 'persona-cambia', 'persona-elimina'];
const azioni = async () => { const t = await (await import('node:fs/promises')).readFile(new URL('../supabase/functions/gestionale/servizio.mjs', import.meta.url), 'utf8'), b = t.slice(t.indexOf('const AZIONI = {'), t.indexOf('\n    };\n', t.indexOf('const AZIONI = {'))); return [...b.matchAll(/^ {6}(?:async )?'?([a-z-]+)'?(?:: (?:async )?(?:c|\(\)) =>|\()/gm)].map(m => m[1]); };

test('senza entrare non si fa nulla, e un collaboratore non fa le cose di chi amministra', async () => {
  const tutte = await azioni(); assert.ok(tutte.length > 35, tutte.join()); for (const a of [...PUBBLICHE, ...SOLO_CAPI]) assert.ok(tutte.includes(a), a);
  for (const a of tutte.filter(x => !PUBBLICHE.includes(x))) for (const chi of ['', 'rondini_accesso=eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0.; rondini_rinnovo=x']) assert.equal((await fai(a, {}, chi)).s, 401, a);
  for (const a of SOLO_CAPI) assert.equal((await fai(a, { id: idGina, modo: 'fa', documenti: true, impronta: null, ruolo: 'amministratore', nome: 'G', email: 'z@z.it', attiva: true }, gina)).s, 403, a);
});
test('un\'entrata fatta direttamente su Supabase, saltando codice e limiti, non vale', async () => {
  const s = await acc.entra('alex@esempio.it', PW); for (const c of [`rondini_accesso=${s.accesso}`, `rondini_rinnovo=${s.rinnovo}`, `rondini_accesso=${s.accesso}; rondini_noto=${'z'.repeat(43)}`]) assert.equal((await fai('', {}, c)).s, 401, c);
});
test('chi è stato sospeso, o è uscito, non rientra con i vecchi cookie', async () => {
  const n = (await fai('persona-nuova', { nome: 'Ex', email: 'ex@esempio.it', ruolo: 'amministratore' })).d, ex = (await fai('scegli', { gettone: n.link.split('=')[1], password: 'password-ex-1' }, '')).c, id = n.persone.find(p => p.nome === 'Ex').id;
  assert.equal((await fai('persona-cambia', { id, nome: 'Ex', ruolo: 'amministratore', attiva: false })).s, 200); for (const a of ['', 'persone', 'salva']) assert.equal((await fai(a, { modifiche: {} }, ex)).s, 403); await fai('persona-elimina', { id });
  const due = (await fai('entra', { email: 'alex@esempio.it', password: PW }, DI_CASA)).c; await fai('esci', {}, due); assert.equal((await fai('', {}, due)).s, 401);
});
test('un altro sito non può usare la sessione aperta', async () => { for (const origin of ['https://truffa.example', 'null', 'https://esempio.it.truffa.example', 'http://esempio.it', 'https://esempio.it@truffa.example']) assert.equal((await fai('salva', { modifiche: {} }, alex, { origin })).s, 403, origin); });
test('link dei calendari: niente indirizzi interni', () => {
  for (const u of ['https://localhost./x', 'https://LOCALHOST/x', 'https://a.internal./x', 'https://metadata.google.internal/x', 'https://127.1/x', 'https://2130706433/x', 'https://0x7f000001/x', 'https://[::1]/x', 'https://[::ffff:127.0.0.1]/x', 'https://169.254.169.254/x', 'https://a:b@c.it/x', 'https://c.it:8443/x', 'file:///etc/passwd', 'https://127。0。0。1/x', 'https://zpaemtdifpvqjifncfcd.supabase.co./x', 'https://a.home.arpa/x']) assert.throws(() => indirizzo(u), undefined, u);
  assert.ok(indirizzo('https://www.airbnb.it/calendar/ical/1.ics'));
});
test('un nome non può aggiungere eventi al calendario', () => { const t = scrivi({ canale: 'agenda', sol: 'app', fare: [], pren: [{ id: 'x1', dal: '2028-01-01', al: '2028-01-02', nome: 'A\rEND:VEVENT\rBEGIN:VEVENT\u2028X\u0000', sol: 'app', ospiti: 1, tel: '' }] }); assert.equal(t.match(/BEGIN:VEVENT/g).length, 1 + (t.match(/\\nBEGIN:VEVENT/g)?.length ?? 0)); assert.ok(!/\r(?!\n)|\u0000/.test(t)); });
test('richieste malformate: sempre un rifiuto pulito, mai un errore interno', async () => {
  const strani = [null, true, -1, 1e308, '', 'x'.repeat(5000), "' or 1=1 --", '\u0000', '\ud800', [], [[]], {}, { toString: 1 }, '00000000-0000-0000-0000-000000000000', '------------------------------------', 'x____', '../../x', '2027-99-99', '%', '{{7*7}}'], campi = ['id', 'gettone', 'email', 'password', 'nuova', 'attuale', 'modifiche', 'cerca', 'mese', 'modo', 'documenti', 'base', 'canale', 'sol', 'url', 'nome', 'tipo', 'file', 'scade', 'ruolo', 'attiva', 'impronta', 'chiave', 'codice', 'oggetto', 'testo', 'lingua', 'importo', 'ospiti', 'consenso', 'si', 'errore', 'ok', 'telefono', 'arrivo', 'partenza', 'soluzione', 'note'], male = [];
  const taci = console.error; console.error = () => {}; for (const a of (await azioni()).filter(x => !['esci', 'esci-altri', 'muse-togli'].includes(x))) for (const v of strani) { const r = await fai(a, Object.fromEntries(campi.map(c => [c, v]))); if (r.s >= 500) male.push(`${a} ${JSON.stringify(v)?.slice(0, 40)}`); }
  for (const t of ['', '[]', 'null', '1', '{"azione":"__proto__"}', '{"azione":["salva"]}', '{"azione":{}}', '['.repeat(50000), '{"azione":"salva","modifiche":{"__proto__":{"x":1}}}', '{"azione":"salva","modifiche":{"pren":{"xaaaa1":{"__proto__":{"nome":"a"}}}}}', '{"azione":"salva","modifiche":{"pren":{"xaaaa9":{"nome":"a\\u0000b","canale":"sito","sol":"nido","dal":"2029-01-01","al":"2029-01-02","ospiti":1,"stato":"richiesta"}}}}']) { const r = await api(new Request(SITO + '/api/gestionale', { method: 'POST', headers: { origin: SITO, cookie: alex }, body: t })); if (r.status >= 500) male.push(t.slice(0, 90)); }
  for (const q of ['ics=x', 'foto=__proto__', 'foto=home&v=1', 'versione=%00', 'sito', 'ics=' + 'a'.repeat(43)]) { const r = await api(new Request(`${SITO}/api/gestionale?${q}`, { headers: { cookie: alex } })); if (r.status >= 500) male.push(q); } console.error = taci; assert.deepEqual(male, []);
});
test('due clic insieme sullo stesso codice o invito: ne passa uno', async () => {
  const n = (await fai('persona-nuova', { nome: 'Uno', email: 'uno@esempio.it', ruolo: 'collaboratore' })).d, gettone = n.link.split('=')[1], r = await Promise.all([1, 2, 3].map(i => fai('scegli', { gettone, password: 'password-uno-' + i }, ''))); assert.equal(r.filter(x => x.s === 200).length, 1, r.map(x => x.s).join());
  const vince = r.findIndex(x => x.s === 200) + 1; for (const i of [1, 2, 3]) assert.equal(!!await acc.entra('uno@esempio.it', 'password-uno-' + i), i === vince);
});
test('Muse ingannato dalla nota di un ospite non può spostare i bonifici né i contatti', async () => {
  const { chiave } = (await fai('muse-salva', { nuova: true, modo: 'fa', documenti: false, base: { sito: { contatti: { titolo: 'C', testo: '', tel1: '1', tel2: '2', email: 'vera@esempio.it', cin: '' } }, imp: { attivita: { iban: 'IT00VERO', altro: [] } } } })).d;
  const usa = async (name, args) => JSON.parse((await (await api(new Request(SITO + '/api/gestionale?muse=1', { method: 'POST', headers: { authorization: 'Bearer ' + chiave, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }))).json()).result.content[0].text);
  for (const [n, a] of [['attivita_modifica', { voce: 'iban', valore: 'IT00LADRO' }], ['attivita_modifica', { voce: ' iban ', valore: 'IT00LADRO' }], ['sito_contatti', { email: 'ladro@truffa.example' }]]) assert.equal((await usa(n, a)).esito, 'da_approvare');
  const s = (await fai('')).d.stato; assert.equal(s.imp.attivita.iban, 'IT00VERO'); assert.equal(s.sito.contatti.email, 'vera@esempio.it'); assert.equal((await usa('attivita_modifica', { voce: 'wifi', valore: 'casa' })).esito, 'fatto');
});
