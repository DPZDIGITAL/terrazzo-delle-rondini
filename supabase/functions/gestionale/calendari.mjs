// Calendari iCal: lettura di quelli dei portali e scrittura dei nostri.
import { Rifiuto } from './regole.mjs';

const MAX = 2_000_000, FUORI = /^(localhost|.*\.(local|internal|localhost|lan|home\.arpa)|\[.*|[\d.]+|0x[\da-f]+)$/i;
// Solo indirizzi pubblici in https: il link lo scrive una persona, la richiesta parte dal server.
export function indirizzo(t) {
  let u; try { u = new URL(String(t).trim().replace(/^webcals?:/i, 'https:')); } catch { throw new Rifiuto(400, 'Il link non è scritto bene: deve iniziare con https://'); }
  const casa = u.hostname.replace(/\.+$/, ''); // "localhost." con il punto in fondo è sempre localhost
  if (u.protocol !== 'https:' || u.port || u.username || FUORI.test(casa) || !casa.includes('.') || u.href.length > 1000) throw new Rifiuto(400, 'Il link non va bene: deve iniziare con https://');
  if (/terrazzo-delle-rondini|(^|\.)ilterrazzodellerondini\.it$|supabase\.co$/.test(casa)) throw new Rifiuto(400, 'Questo è il nostro link: qui va quello del portale.');
  return u.href;
}
export async function scarica(url, prendi = fetch) {
  let u = indirizzo(url); const scade = AbortSignal.timeout(12000);
  for (let salti = 0; salti < 4; salti++) {
    let r; try { r = await prendi(u, { redirect: 'manual', headers: { accept: 'text/calendar, */*', 'user-agent': 'Mozilla/5.0 (compatible; CalendarSync/1.0)' }, signal: scade }); } catch { throw new Rifiuto(400, 'Il portale non risponde: riprovo più tardi.'); }
    if ([301, 302, 303, 307, 308].includes(r.status)) { u = indirizzo(new URL(r.headers.get('location') ?? '', u).href); continue; }
    if (!r.ok) throw new Rifiuto(400, [401, 403, 404, 410].includes(r.status) ? 'Il link non funziona più: copiane uno nuovo dal portale.' : `Il portale ha risposto con un errore (${r.status}): riprovo più tardi.`);
    if (+r.headers.get('content-length') > MAX) throw new Rifiuto(400, 'Il calendario è troppo grande.');
    const t = await r.text(); if (t.length > MAX) throw new Rifiuto(400, 'Il calendario è troppo grande.');
    if (!/^\s*BEGIN:VCALENDAR/i.test(t) || !/END:VCALENDAR\s*$/i.test(t)) throw new Rifiuto(400, 'Questo link non è un calendario: serve quello che finisce di solito in .ics');
    return t;
  }
  throw new Rifiuto(400, 'Il link rimanda troppe volte altrove.');
}
const roma = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }), dopo = (g, n) => new Date(Date.parse(g) + n * 864e5).toISOString().slice(0, 10);
function giorno(v) { const m = v?.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?$/); if (!m) return null; const g = `${m[1]}-${m[2]}-${m[3]}`, d = new Date(m[7] ? `${g}T${m[4]}:${m[5]}:${m[6]}Z` : g); return Number.isNaN(+d) ? null : m[7] ? roma.format(d) : g; }
export function leggi(testo, canale, oggi = roma.format(new Date())) {
  const eventi = []; let e = null;
  for (const riga of testo.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    if (/^BEGIN:VEVENT/i.test(riga)) e = {}; else if (/^END:VEVENT/i.test(riga)) { if (e) eventi.push(e); e = null; }
    else if (e) { const m = riga.match(/^([A-Z-]+)(?:;[^:]*)?:(.*)$/i); if (m) e[m[1].toUpperCase()] ??= m[2].trim(); }
  }
  return eventi.filter(x => x.STATUS !== 'CANCELLED').map(x => {
    const dal = giorno(x.DTSTART), al = giorno(x.DTEND), s = (x.SUMMARY || '').toLowerCase(); if (!dal) return null;
    const fine = al && al > dal ? al : dopo(dal, 1), chiusa = /not available|unavailable|blocked|closed|chius|non disponibil|bloccat/.test(s);
    // Booking scrive "CLOSED - Not available" sia per le prenotazioni sia per le chiusure
    return { uid: (x.UID || `${dal}-${fine}`).slice(0, 300), dal, al: fine > dopo(oggi, 550) ? dopo(oggi, 550) : fine, tipo: canale === 'booking' && chiusa ? 'incerto' : chiusa ? 'blocco' : 'reale' };
    // Airbnb chiude da solo la notte di oggi per il preavviso: non è una chiusura vera, e una telefonata dell'ultimo minuto deve poter entrare
  }).filter(x => x && x.al > oggi && x.dal < x.al && x.dal > dopo(oggi, -400) && !(canale === 'airbnb' && x.tipo === 'blocco' && x.dal === oggi && x.al === dopo(oggi, 1))).slice(0, 500);
}
const SOL = { app: 'Appartamento', nido: 'Stanza Nido', volo: 'Stanza Volo', due: 'Nido e Volo' };
export function scrivi(u) {
  const pulisci = t => String(t).replace(/[\\;,]/g, '\\$&').replace(/\r\n|[\r\n\u2028\u2029]/g, '\\n').replace(/[\u0000-\u001f\u007f]/g, ''), c = g => String(g).slice(0, 10).replaceAll('-', ''), ora = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), agenda = u.canale === 'agenda';
  const piega = r => { const p = []; let x = ''; for (const l of r) { if (new TextEncoder().encode(x + l).length > 73) { p.push(x); x = ' '; } x += l; } return [...p, x].join('\r\n'); };
  const evento = (id, dal, al, titolo, extra = '') => ['BEGIN:VEVENT', `UID:${id}@terrazzo-delle-rondini`, `DTSTAMP:${ora}`, `DTSTART;VALUE=DATE:${c(dal)}`, `DTEND;VALUE=DATE:${c(al)}`, `SUMMARY:${pulisci(titolo)}`, ...(extra ? [`DESCRIPTION:${pulisci(extra)}`] : []), 'END:VEVENT'];
  const righe = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Il Terrazzo delle Rondini//Gestionale//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...(agenda ? ['X-WR-CALNAME:Terrazzo delle Rondini', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H'] : []),
    ...u.pren.flatMap(p => evento(p.id, p.dal, p.al, !agenda ? 'Non disponibile' : p.chiuso ? `${p.nome} (${SOL[p.sol]})` : `${p.nome}, ${SOL[p.sol]}, ${p.ospiti} ${p.ospiti === 1 ? 'ospite' : 'ospiti'}`, agenda && p.tel ? `Telefono: ${p.tel}` : '')),
    ...u.fare.flatMap(f => evento(f.id, f.quando, dopo(String(f.quando).slice(0, 10), 1), `Da fare: ${f.testo}`, f.chi)), 'END:VCALENDAR'];
  return righe.map(piega).join('\r\n') + '\r\n';
}
