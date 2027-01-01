// Dati degli ospiti: controllo di quello che arriva dal check-in e file per i due portali.
// Questura: tracciato di Alloggiati Web, 168 caratteri. Regione: tracciato TXT di Ross1000 (Istrice nelle Marche), 328 caratteri.
// Campi di lunghezza fissa, riempiti con spazi; righe separate da CRLF, senza nulla dopo l'ultima.
import { Rifiuto } from './regole.mjs';
const no = t => { throw new Rifiuto(400, t); };
export const ITALIA = '100000100', DOCUMENTI = ['IDELE', 'IDENT', 'PASOR', 'PATEN'];
export const MOTIVI = ['Non Specificato', 'Balneare', 'Culturale', 'Enogastronomico', 'Escursionistico/Naturalistico', 'Cicloturismo', 'Sportivo/Fitness', 'Religioso', 'Congressuale/Affari', 'Altro motivo'];
export const MEZZI = ['Non Specificato', 'Auto', 'Treno', 'Aereo', 'Moto', 'Caravan/Autocaravan', 'Pullman', 'Bicicletta', 'Altro mezzo'];
const ascii = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").replace(/ß/g, 'ss').replace(/[øØ]/g, 'o').replace(/[łŁ]/g, 'l').replace(/[æÆ]/g, 'ae').replace(/[đĐ]/g, 'd').replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
const nomeProprio = (x, max, cosa, n) => { const t = typeof x === 'string' ? ascii(x) : ''; return t && t.length <= max && /^[A-Z][A-Z '.-]*$/.test(t) ? t : no(`Ospite ${n}: controlla ${cosa}, in lettere latine come sul documento.`); };
const giorno = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;

// "luoghi" traduce i codici: dal modulo si prende solo il codice, nome e provincia li mette l'archivio.
export async function ospiti(c, max, arrivo, luoghi) {
  const l = c.ospiti; if (!Array.isArray(l) || !l.length || l.length > max) no(`Gli ospiti devono essere da 1 a ${max}.`);
  if (l.some(x => !x || typeof x !== 'object')) no('Dati non validi');
  const codici = [...new Set(l.flatMap(x => [x.natoA, x.natoStato, x.cittadinanza, x.resA, x.resStato, x.docLuogo]).filter(x => typeof x === 'string' && /^\d{9}$/.test(x)))], m = await luoghi(codici);
  const gruppo = c.insieme === 'gruppo';
  const stato = (x, cosa, n) => m[x]?.s ? { c: x, n: m[x].n } : no(`Ospite ${n}: scegli ${cosa} dall'elenco.`);
  const comune = (x, cosa, n, attuale) => m[x] && !m[x].s && !(attuale && m[x].f) ? { c: x, n: m[x].n, p: m[x].p } : no(`Ospite ${n}: scegli ${cosa} dall'elenco.`);
  return l.map((x, i) => {
    const n = i + 1, primo = !i, r = { tipo: l.length === 1 ? '16' : primo ? (gruppo ? '18' : '17') : gruppo ? '20' : '19', cognome: nomeProprio(x.cognome, 50, 'il cognome', n), nome: nomeProprio(x.nome, 30, 'il nome', n) };
    r.sesso = ['1', '2'].includes(x.sesso) ? x.sesso : no(`Ospite ${n}: indica il sesso come sul documento.`);
    r.nato = giorno(x.nato) && x.nato > '1900-01-01' && x.nato <= arrivo ? x.nato : no(`Ospite ${n}: controlla la data di nascita.`);
    r.natoStato = stato(x.natoStato, 'lo stato di nascita', n); r.natoA = x.natoStato === ITALIA ? comune(x.natoA, 'il comune di nascita', n) : null;
    r.cittadinanza = stato(x.cittadinanza, 'la cittadinanza', n);
    r.resStato = stato(x.resStato, 'lo stato di residenza', n); r.resA = x.resStato === ITALIA ? comune(x.resA, 'il comune di residenza', n, true) : null;
    if (primo) {
      const num = typeof x.docNumero === 'string' ? ascii(x.docNumero).replace(/[^A-Z0-9]/g, '') : '';
      if (!DOCUMENTI.includes(x.docTipo)) no('Scegli il tipo di documento.'); if (num.length < 4 || num.length > 20) no('Controlla il numero del documento.');
      const d = m[x.docLuogo]; if (!d || x.docLuogo === ITALIA || (!d.s && d.f)) no('Scegli dall\'elenco dove è stato rilasciato il documento.');
      r.doc = { tipo: x.docTipo, numero: num, luogo: { c: x.docLuogo, n: d.n } };
    }
    return r;
  });
}
export const scelta = (x, lista) => lista.includes(x) ? x : lista[0];
export const ora = x => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : '';

const campo = (t, n) => String(t ?? '').slice(0, n).padEnd(n), cifre = (t, n) => String(t).padStart(n, '0'), data = g => g.split('-').reverse().join('/');
const notti = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const questura = a => a.ospiti.map(o => [
  o.tipo, data(a.dal), cifre(Math.min(30, notti(a.dal, a.al)), 2), campo(o.cognome, 50), campo(o.nome, 30), o.sesso, data(o.nato), campo(o.natoA?.c, 9), campo(o.natoA?.p, 2), o.natoStato.c, o.cittadinanza.c,
  campo(o.doc?.tipo, 5), campo(o.doc?.numero, 20), campo(o.doc?.luogo.c, 9)
].join('')).join('\r\n');

// Codice della riga: sempre lo stesso per la stessa persona, così un secondo invio corregge invece di raddoppiare
function sigla(t) { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of t) { const k = c.charCodeAt(0); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); } return (((a >>> 0) * 4096 + ((b >>> 0) & 4095)).toString(36)).toUpperCase().padStart(9, '0').slice(-9); }
export const regione = (arrivi, { camere, letti }) => arrivi.filter(a => a.ospiti.length).flatMap(a => a.ospiti.map((o, i) => [
  o.tipo, data(a.dal), campo(o.cognome, 50), campo(o.nome, 30), o.sesso, data(o.nato), campo(o.natoA?.c, 9), campo(o.natoA?.p, 2), o.natoStato.c, o.cittadinanza.c, campo(o.resA?.c, 9), campo(o.resA?.p, 2), o.resStato.c, campo('', 50),
  campo(o.doc?.tipo, 5), campo(o.doc?.numero, 20), campo(o.doc?.luogo.c, 9), data(a.al), campo(a.motivo || MOTIVI[0], 30), campo(a.mezzo || MEZZI[0], 30),
  ...(i ? [campo('', 10)] : [cifre(['app', 'due'].includes(a.sol) ? 2 : 1, 3), cifre(camere, 3), cifre(letti, 4)]), ' ', sigla(a.pren) + i.toString(36).toUpperCase(), '1'
].join(''))).join('\r\n');
