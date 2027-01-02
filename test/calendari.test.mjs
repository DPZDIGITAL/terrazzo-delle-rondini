import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { crea } from '../supabase/functions/gestionale/servizio.mjs';
import { indirizzo, leggi } from '../supabase/functions/gestionale/calendari.mjs';
import { DI_CASA, accessiFinti, cassettoFinto, database, primo } from './finta.mjs';

const SITO = 'https://esempio.it', g = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), c = x => x.replaceAll('-', '');
let db, pool, api, alex, feed = {}, cassetto = cassettoFinto();
const ics = (...e) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${e.map(([uid, dal, al, s]) => `BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${c(dal)}\r\nDTEND;VALUE=DATE:${c(al)}\r\nUID:${uid}\r\nSUMMARY:${s}\r\nEND:VEVENT\r\n`).join('')}END:VCALENDAR\r\n`;
const prendi = async u => feed[u] === undefined ? new Response('', { status: 404 }) : typeof feed[u] === 'string' ? new Response(feed[u]) : feed[u]();
before(async () => { ({ db, pool } = await database('rondini_cal')); const acc = accessiFinti(pool); await primo(db, acc); api = crea({ accessi: acc, db, cassetto, prendi, origini: /^https:\/\/esempio\.it$/ }); alex = (await fai('entra', { email: 'alex@esempio.it', password: 'password-di-prova-1' }, DI_CASA)).c; });
after(() => pool.end());
async function fai(azione, x = {}, chi = alex) { const r = await api(new Request(SITO + '/api/gestionale', { method: 'POST', headers: { origin: SITO, ...(chi && { cookie: chi }) }, body: JSON.stringify({ azione, ...x }) })); return { s: r.status, d: await r.json(), c: r.headers.getSetCookie().map(y => y.split(';')[0]).join('; ') }; }
const stato = async () => (await (await api(new Request(SITO + '/api/gestionale', { headers: { cookie: alex } }))).json()).stato, uscita = async t => (await api(new Request(`${SITO}/api/gestionale?ics=${t}.ics`))).text();
const attive = async () => (await stato()).pren.filter(p => p.stato !== 'annullata').map(p => [p.canale, p.sol, p.dal, p.al, p.stato].join(' ')).sort();
const pren = o => ({ nome: 'Ospite Prova', canale: 'telefono', sol: 'nido', dal: g(10), al: g(12), ospiti: 2, bambini: 0, stato: 'confermata', totale: 1, pagato: 0, ...o });
const A = 'https://www.airbnb.it/calendar/ical/1.ics?s=aa', B = 'https://ical.booking.com/v1/export?t=bb'; let ia, ib;

test('lettura dei calendari: date, righe spezzate, chiusure', () => {
  const x = leggi('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:lungo\r\n  issimo\r\nDTSTART:20270701T220000Z\r\nDTEND:20270703T080000Z\r\nSUMMARY:Reserved\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:b\r\nDTSTART;VALUE=DATE:20270710\r\nSUMMARY:Airbnb (Not available)\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:v\r\nDTSTART;VALUE=DATE:20250710\r\nEND:VEVENT\r\nEND:VCALENDAR', 'airbnb', '2027-01-01');
  assert.deepEqual(x, [{ uid: 'lungo issimo', dal: '2027-07-02', al: '2027-07-03', tipo: 'reale' }, { uid: 'b', dal: '2027-07-10', al: '2027-07-11', tipo: 'blocco' }]);
});
test('solo link pubblici in https', () => { for (const u of ['http://a.it/x.ics', 'https://localhost/x', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://2130706433/x', 'https://a.internal/x', 'https://u:p@a.it/', 'https://a.it:8443/', 'file:///etc/passwd', 'ciao', 'https://terrazzo-delle-rondini.netlify.app/api/calendario/x', 'https://ilterrazzodellerondini.it/api/calendario/x', 'https://www.ilterrazzodellerondini.it/api/calendario/x']) assert.throws(() => indirizzo(u), u); assert.equal(indirizzo('webcal://a.it/x.ics'), 'https://a.it/x.ics'); });
test('Airbnb: la prenotazione entra, con le cose da fare, e nel nostro link per Airbnb non torna', async () => {
  await fai('salva', { modifiche: { pren: { xtel01: pren() } } }); feed[A] = ics(['r1@airbnb.com', g(20), g(23), 'Reserved'], ['n1@airbnb.com', g(10), g(12), 'Airbnb (Not available)'], ['n2@airbnb.com', g(11), g(14), 'Airbnb (Not available)']);
  const r = await fai('calendario-salva', { canale: 'airbnb', sol: 'nido', url: A }); assert.equal(r.s, 200); ia = r.d.calendari[0]; assert.deepEqual(r.d.esito, { nuove: 2, cambiate: 0, tolte: 0, gia: 1, doppie: 0 });
  assert.deepEqual(await attive(), [` nido ${g(12)} ${g(14)} chiuso`, `airbnb nido ${g(20)} ${g(23)} confermata`, `telefono nido ${g(10)} ${g(12)} confermata`]);
  const s = await stato(), p = s.pren.find(x => x.canale === 'airbnb'); assert.equal(p.cal, true); assert.equal(s.fare.filter(f => f.pren === p.id).length, 3);
  const t = await uscita(ia.gettone); assert.match(t, new RegExp(`DTSTART;VALUE=DATE:${c(g(10))}`)); assert.doesNotMatch(t, new RegExp(c(g(20)))); assert.doesNotMatch(t, /Ospite/);
  assert.equal((await fai('calendario-salva', { canale: 'airbnb', sol: 'nido', url: A })).s, 400);
});
test('rileggere senza novità non cambia nulla, nemmeno quello scritto a mano', async () => {
  let s = await stato(); const p = s.pren.find(x => x.canale === 'airbnb'), { id, cal, ...y } = p; assert.equal((await fai('salva', { modifiche: { pren: { [id]: { ...y, nome: 'Mario Rossi', totale: 300 } } } })).s, 200);
  const n = (await pool.query('select n from gestionale.revisione')).rows[0].n; assert.deepEqual((await fai('calendario-aggiorna', { id: ia.id })).d.esito, { nuove: 0, cambiate: 0, tolte: 0, gia: 1, doppie: 0 }); assert.equal((await pool.query('select n from gestionale.revisione')).rows[0].n, n);
  s = await stato(); assert.equal(s.pren.find(x => x.id === id).nome, 'Mario Rossi'); assert.equal(s.pren.find(x => x.id === id).cal, true);
});
test('Booking: scritta unica, eco delle date già nostre, doppia prenotazione segnalata', async () => {
  feed[B] = ics(['k1@booking.com', g(20), g(23), 'CLOSED - Not available'], ['k2@booking.com', g(30), g(33), 'CLOSED - Not available'], ['k3@booking.com', g(60), g(200), 'CLOSED - Not available']);
  const r = await fai('calendario-salva', { canale: 'booking', sol: 'app', url: B }); ib = r.d.calendari.find(x => x.canale === 'booking'); assert.deepEqual(r.d.esito, { nuove: 2, cambiate: 0, tolte: 0, gia: 1, doppie: 0 });
  assert.ok((await attive()).includes(`booking app ${g(30)} ${g(33)} confermata`)); assert.ok((await attive()).includes(` app ${g(60)} ${g(200)} chiuso`));
  feed[A] = ics(['r1@airbnb.com', g(20), g(23), 'Reserved'], ['r2@airbnb.com', g(31), g(34), 'Reserved']); assert.equal((await fai('calendario-aggiorna', { id: ia.id })).d.esito.doppie, 1); assert.ok((await attive()).includes(`airbnb nido ${g(31)} ${g(34)} richiesta`));
});
test('date spostate, cancellate e ricomparse', async () => {
  feed[A] = ics(['r1@airbnb.com', g(21), g(24), 'Reserved']); let r = await fai('calendario-aggiorna', { id: ia.id }); assert.equal(r.d.esito.cambiate, 1); let s = await stato(), p = s.pren.find(x => x.nome === 'Mario Rossi'); assert.equal(p.dal, g(21)); assert.ok(s.fare.some(f => f.pren === p.id && f.quando === g(24)));
  feed[A] = ics(['altro@airbnb.com', g(50), g(52), 'Reserved']); await fai('calendario-aggiorna', { id: ia.id }); s = await stato(); assert.equal(s.pren.find(x => x.id === p.id).stato, 'annullata'); assert.equal(s.fare.filter(f => f.pren === p.id).length, 0);
  feed[A] = ics(['r1@airbnb.com', g(21), g(24), 'Reserved'], ['altro@airbnb.com', g(50), g(52), 'Reserved']); await fai('calendario-aggiorna', { id: ia.id }); s = await stato(); assert.equal(s.pren.find(x => x.id === p.id).stato, 'confermata');
  // annullata a mano: non torna da sola
  const { id, cal, ...y } = s.pren.find(x => x.id === p.id); await fai('salva', { modifiche: { pren: { [id]: { ...y, stato: 'annullata' } } } }); await fai('calendario-aggiorna', { id: ia.id }); assert.equal((await stato()).pren.find(x => x.id === id).stato, 'annullata');
  // cambia solo il codice dell'evento
  feed[A] = ics(['nuovo@airbnb.com', g(50), g(52), 'Reserved']); assert.deepEqual((await fai('calendario-aggiorna', { id: ia.id })).d.esito, { nuove: 0, cambiate: 0, tolte: 0, gia: 0, doppie: 0 });
});
test('calendario rotto o svuotato: non si perde niente e si vede l\'errore', async () => {
  feed[A] = ics(['nuovo@airbnb.com', g(50), g(52), 'Reserved'], ['z@airbnb.com', g(54), g(56), 'Reserved']); await fai('calendario-aggiorna', { id: ia.id }); const prima = await attive();
  for (const x of ['<html>', 'BEGIN:VCALENDAR\r\n', ics(), undefined, () => { throw new Error('rete'); }, () => new Response('', { status: 302, headers: { location: 'http://169.254.169.254/' } })]) { feed[A] = x; const r = await fai('calendario-aggiorna', { id: ia.id }); assert.ok(r.d.esito.errore); assert.ok(r.d.calendari.find(y => y.id === ia.id).errore); assert.deepEqual(await attive(), prima); }
});
test('il battito legge solo i calendari non letti da poco', async () => {
  let letti = 0; feed[A] = () => { letti++; return new Response(ics(['nuovo@airbnb.com', g(50), g(52), 'Reserved'])); }; await fai('battito', {}, ''); assert.equal(letti, 0); await pool.query("update gestionale.calendari set tentativo = now() - interval '20 minutes'"); await Promise.all([fai('battito', {}, ''), fai('battito', {}, '')]); assert.equal(letti, 1);
});
test('agenda per il telefono: nomi e cose da fare; link sbagliati fuori', async () => {
  const r = await fai('calendario-salva', { canale: 'agenda' }), t = await uscita(r.d.calendari.find(x => x.canale === 'agenda').gettone); assert.match(t, /SUMMARY:Ospite Prova\\, Stanza Nido\\, 2 ospiti/); assert.match(t, /SUMMARY:Da fare: /); assert.ok(t.split('\r\n').every(x => Buffer.byteLength(x) <= 75));
  assert.equal((await api(new Request(`${SITO}/api/gestionale?ics=${'a'.repeat(43)}`))).status, 404); assert.equal((await fai('calendari', {}, '')).s, 401);
  await fai('calendario-elimina', { id: ib.id }); assert.ok((await attive()).some(x => x.startsWith('booking app')), 'le prenotazioni restano');
});
test('richiesta dal modulo del sito', async () => {
  const x = { soluzione: 'B&B, Stanza Nido (quadrupla)', arrivo: '2027-07-31', partenza: '2027-08-02', ospiti: '6', bambini: '1', nome: 'Hanna', telefono: '333 1234567', email: 'h@esempio.it', note: 'Ciao', consenso: 'sì' };
  assert.equal((await fai('richiesta', x, '')).s, 200); assert.equal((await fai('richiesta', x, '')).s, 200); const l = (await stato()).pren.filter(p => p.nome === 'Hanna'); assert.equal(l.length, 1); assert.equal(l[0].stato, 'richiesta'); assert.equal(l[0].totale, 230); assert.equal(l[0].ospiti, 4); assert.match(l[0].note, /6 ospiti/);
  for (const o of [{ sito: 'spam' }, { soluzione: 'x' }, { partenza: '2027-07-31' }, { partenza: '2028-07-31' }, { arrivo: '2020-01-01', partenza: '2020-01-03' }, { nome: '' }]) assert.equal((await fai('richiesta', { ...x, ...o }, '')).s, 400);
  for (let i = 0; i < 20; i++) await fai('richiesta', { ...x, email: `h${i}@esempio.it` }, ''); assert.equal((await stato()).pren.filter(p => p.nome === 'Hanna').length, 15);
});
test('canali, informazioni e documenti', async () => {
  const canali = [{ id: 'sito', nome: 'Sito', col: 'verde', link: '', gestione: '', spento: false }, { id: 'vrbo', nome: 'Vrbo', col: 'blu', link: 'https://www.vrbo.com/1', gestione: '', spento: false }];
  assert.equal((await fai('salva', { modifiche: { imp: { canali, comm: { vrbo: 8 }, attivita: { cin: 'IT109', strano: 'x', altro: [{ n: 'Chiavi', v: 'Graziella' }] } }, pren: { xvrbo1: pren({ canale: 'vrbo', dal: g(300), al: g(302) }) } } })).s, 200);
  const s = await stato(); assert.deepEqual(s.imp.canali, canali); assert.deepEqual(s.imp.attivita, { cin: 'IT109', altro: [{ n: 'Chiavi', v: 'Graziella' }] });
  for (const x of [{ canali: [] }, { canali: [canali[0], canali[0]] }, { canali: [{ ...canali[0], link: 'javascript:alert(1)' }] }, { canali: [{ ...canali[0], id: 'A b' }] }]) assert.equal((await fai('salva', { modifiche: { imp: x } })).s, 400);
  const pdf = Buffer.from('%PDF-1.4 prova').toString('base64'), r = await fai('documento-nuovo', { nome: 'SCIA', tipo: 'Licenze', scade: '2027-12-31', file: pdf }); assert.equal(r.s, 200); assert.equal(r.d.documenti[0].mime, 'application/pdf'); assert.equal(r.d.documenti[0].file, undefined);
  assert.match((await fai('documento-apri', { id: r.d.documenti[0].id })).d.link, /__doc/); assert.equal((await fai('documento-nuovo', { nome: 'x', tipo: 'x', file: Buffer.from('<script>').toString('base64') })).s, 400); assert.equal((await fai('documenti', {}, '')).s, 401);
  assert.equal((await fai('documento-elimina', { id: r.d.documenti[0].id })).d.documenti.length, 0); assert.equal(cassetto.m.size, 0);
});
test('la notte di oggi chiusa dal preavviso di Airbnb non conta', () => {
  const uno = (dal, al, s) => leggi(`BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:a\r\nDTSTART;VALUE=DATE:${dal}\r\nDTEND;VALUE=DATE:${al}\r\nSUMMARY:${s}\r\nEND:VEVENT\r\nEND:VCALENDAR`, 'airbnb', '2027-01-01').length, no = 'Airbnb (Not available)';
  assert.equal(uno('20270101', '20270102', no), 0); assert.equal(uno('20270101', '20270102', 'Reserved'), 1);
  assert.equal(uno('20270101', '20270105', no), 1); assert.equal(uno('20270102', '20270103', no), 1);
});
