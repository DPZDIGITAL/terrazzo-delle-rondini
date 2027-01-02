// Le email del modulo del sito: l'avviso ad Alex e Graziella e la risposta automatica all'ospite. La grafica è quella di gestionale/email.js.
const Email = require('../gestionale/email.js');
const { esc, guscio, riga, bottone } = Email;
const SOL = { Appartamento: 'app', 'B&B, Stanza Nido (quadrupla)': 'nido', 'B&B, Stanza Volo (matrimoniale)': 'volo', 'B&B, entrambe le stanze': 'due' };
// Dai campi del modulo ai nomi usati dal gestionale
const dati = d => ({ nome: d.nome || 'ospite', sol: SOL[d.soluzione] ?? d.soluzione ?? '', dal: d.arrivo, al: d.partenza, ospiti: d.ospiti, bambini: +d.bambini || 0, prezzo: d.prezzo, totale: +String(d.totale || '').replace(/\./g, '').replace(',', '.').match(/\d+(\.\d+)?/)?.[0] || 0, pagato: 0, canale: 'sito' });
const giorno = g => Email.giorno(g, 'it');
// Il modulo è pubblico: si può compilare anche senza passare dalla pagina. Il link di WhatsApp si rifà dal telefono, mai quello che arriva.
function whatsapp(tel) { let n = String(tel ?? '').replace(/\D/g, ''); if (n.startsWith('00')) n = n.slice(2); else if (n.length === 10 && n.startsWith('3')) n = '39' + n; return n.length >= 9 && n.length <= 15 ? `https://wa.me/${n}` : ''; }
// La risposta automatica porta la nostra firma a un indirizzo scritto da chiunque: dentro va solo quello che il modulo può davvero produrre, mai testo libero.
function perOspite(d) {
  const g = x => /^20\d\d-\d\d-\d\d$/.test(x ?? '') && !Number.isNaN(Date.parse(x)), n = x => /^\d$/.test(String(x ?? '').trim());
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(d.email ?? '') || d.email.length > 200 || !Object.hasOwn(SOL, d.soluzione ?? '') || !g(d.arrivo) || !g(d.partenza) || d.partenza <= d.arrivo || !n(d.ospiti) || d.bambini && !n(d.bambini)) return null;
  const nome = String(d.nome ?? '').trim().split(/\s+/)[0];
  return { email: d.email, soluzione: d.soluzione, arrivo: d.arrivo, partenza: d.partenza, ospiti: d.ospiti, bambini: d.bambini, nome: /^[\p{L}\p{M}'’-]{1,30}$/u.test(nome) ? nome : 'ospite', prezzo: /^(\d{1,4} € a notte( dal \d{1,2} [a-z]+)? \([a-z ]+\)(; )?){1,6}$/.test(d.prezzo ?? '') ? d.prezzo : '' };
}

function ownerEmail(x) {
  const d = Object.fromEntries(Object.entries(x).map(([k, v]) => [k, String(v ?? '').replace(/[^\P{C}\n]/gu, '').slice(0, k === 'note' ? 2000 : 200)]));
  const b = dati(d), notti = Math.round((Date.parse(d.partenza) - Date.parse(d.arrivo)) / 864e5), dentro = `<tr><td style="padding:28px 26px 26px">
<div style="display:inline-block;background:#f4eee2;color:#6b4a1f;font-weight:bold;font-size:13px;padding:6px 14px;border-radius:999px;margin-bottom:14px">Nuova richiesta dal sito</div>
<div style="font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.25;color:#045050;margin-bottom:14px">${esc(d.nome)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f1;border-radius:14px;margin:8px 0 20px"><tr><td style="padding:6px 18px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${riga('Soluzione', esc(d.soluzione))}${riga('Arrivo', giorno(d.arrivo))}${riga('Partenza', giorno(d.partenza))}${riga('Notti', notti > 0 ? String(notti) : '')}${riga('Ospiti', esc(d.ospiti) + (b.bambini ? `, di cui ${b.bambini} ${b.bambini === 1 ? 'bambino' : 'bambini'}` : ''))}${riga('Prezzo', esc(d.prezzo || 'da confermare'))}${riga('Telefono', esc(d.telefono))}${riga('Email', esc(d.email))}${riga('Richieste', esc(d.note).replace(/\n/g, '<br>'))}
</table></td></tr></table>
${bottone(`${Email.SITO}/gestionale/#prenotazioni`, 'Apri nel gestionale')}${whatsapp(d.telefono) ? bottone(whatsapp(d.telefono), 'Rispondi su WhatsApp', false) : ''}
<p style="font-size:14px;line-height:1.6;color:#566966;margin:10px 0 0">Nel gestionale vedi se le date sono libere, confermi o rifiuti e mandi l'email all'ospite.</p></td></tr>`;
  return { subject: `Nuova richiesta: ${d.nome || 'ospite'}, ${giorno(d.arrivo)} - ${giorno(d.partenza)}`.replace(/\s+/g, ' '), html: guscio('Nuova richiesta', dentro) };
}
const fatta = (tipo, b, o) => ({ subject: o.oggetto, html: Email.html(tipo, b, { l: 'it', ...o }), text: Email.semplice(tipo, b, { l: 'it', ...o }) });
// Parte da sola appena arriva la richiesta
const guestEmail = d => { const b = dati(d); return fatta('ricevuta', b, Email.bozza('ricevuta', b, { l: 'it' })); };
// Solo per i vecchi bottoni "Conferma la prenotazione" rimasti nelle email già arrivate
function confirmedEmail(d, extra = {}) { const b = dati({ ...d, prezzo: '', totale: extra.totale }), o = Email.bozza('conferma', b, { l: 'it' }); if (extra.messaggio) o.testo += `\n\n${extra.messaggio}`; return fatta('conferma', b, o); }

module.exports = { ownerEmail, guestEmail, confirmedEmail, perOspite, esc, day: giorno, shell: guscio, row: riga };
