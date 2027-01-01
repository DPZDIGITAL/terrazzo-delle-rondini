// Le email agli ospiti: testi pronti e grafica. Lo usano il gestionale (per l'anteprima) e le funzioni di Netlify (per spedire), così quello che si vede è quello che parte.
// Tutto quello che arriva dagli ospiti o dalla casella di testo passa da esc().
const Email = (() => {
  const SITO = 'https://ilterrazzodellerondini.it', MAPPA = 'https://www.google.com/maps/search/?api=1&query=43.1209,13.8059', RECENSIONI = 'https://maps.google.com/?cid=15959386368201734179';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SOL = { it: { app: 'Appartamento, tutta la casa', nido: 'Stanza Nido', volo: 'Stanza Volo', due: 'Stanza Nido e Stanza Volo' }, en: { app: 'Apartment, the whole house', nido: 'Nido room', volo: 'Volo room', due: 'Nido room and Volo room' } };
  const FOTO = { app: 'email-casa', nido: 'email-nido', volo: 'email-volo', due: 'email-nido' };
  const giorno = (g, l) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(g || ''); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3])).toLocaleDateString(l === 'en' ? 'en-GB' : 'it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : esc(g); };
  const soldi = (n, l) => { const [i, d] = (Math.round(n * 100) / 100).toFixed(2).split('.'), x = i.replace(/\B(?=(\d{3})+$)/g, l === 'en' ? ',' : '.'); return l === 'en' ? `€${x}${d === '00' ? '' : '.' + d}` : `${x}${d === '00' ? '' : ',' + d} €`; };
  const notti = b => Math.round((Date.parse(b.al) - Date.parse(b.dal)) / 864e5);
  const breve = g => g.split('-').reverse().join('/');
  // Chi prenota da un portale lascia lì la recensione: i portali non vogliono link verso altri siti
  const PORTALI = { airbnb: 'Airbnb', booking: 'Booking.com' };
  const lingua = b => /^(italia|italy|svizzera italiana|san marino|)$/i.test((b.paese ?? '').trim()) ? 'it' : 'en';

  const SALUTI = {
    it: 'Ciao {nome},\ngrazie per aver soggiornato da noi! Speriamo che la casa, il terrazzo e le colline vi siano piaciuti.\nSe vi siete trovati bene, una recensione ci aiuta tantissimo: bastano due righe. {link}\nVi aspettiamo di nuovo a Lapedona.\nA presto, Alex e Graziella',
    en: 'Hi {nome},\nthank you for staying with us! We hope you enjoyed the house, the terrace and the hills.\nIf you had a good time, a review helps us a lot: a couple of lines are enough. {link}\nWe would love to see you again in Lapedona.\nSee you soon, Alex and Graziella'
  };
  // Il ringraziamento: su WhatsApp il link sta nel testo, nell'email diventa un bottone
  function saluti(b, l, imp, email) {
    const s = { ...SALUTI, ...Object.fromEntries(Object.entries(imp ?? {}).filter(([, x]) => x)) }, p = PORTALI[b.canale], link = p ? (l === 'en' ? `You can leave it on ${p}.` : `Potete lasciarla su ${p}.`) : email ? '' : s.link || RECENSIONI;
    return s[l].replace(/{nome}/g, b.nome.trim().split(/\s+/)[0]).replace(/ *{link}/g, link && ' ' + link).trim();
  }

  // Per ogni situazione: nome nel gestionale, etichetta in alto, titolo, oggetto e testo di partenza in italiano e inglese. "verde" = buona notizia.
  const T = {
    ricevuta: { nome: 'Richiesta ricevuta', foto: 'hero-largo', it: ['Richiesta ricevuta', 'Grazie {nome}!', 'Abbiamo ricevuto la tua richiesta', 'Abbiamo ricevuto la tua richiesta e ti rispondiamo al più presto per confermare date e prezzo.\n\nPer ora non è ancora una prenotazione: vale solo dopo la nostra conferma, e non devi pagare nulla.'],
      en: ['Request received', 'Thank you {nome}!', 'We have received your request', 'We have received your request and will get back to you as soon as possible to confirm dates and price.\n\nThis is not a booking yet: it becomes valid only after our confirmation, and there is nothing to pay now.'] },
    conferma: { nome: 'Prenotazione confermata', verde: true, foto: 'stanza', it: ['Prenotazione confermata', 'Ti aspettiamo, {nome}!', 'Prenotazione confermata', 'La tua prenotazione è confermata. Qui sotto trovi il riepilogo.\n\nQualche giorno prima dell\'arrivo ti mandiamo le indicazioni per raggiungerci. Se intanto hai una domanda, rispondi a questa email o scrivici su WhatsApp.'],
      en: ['Booking confirmed', 'See you soon, {nome}!', 'Your booking is confirmed', 'Your booking is confirmed. Here is the summary.\n\nA few days before you arrive we will send you directions. If you have any questions in the meantime, reply to this email or write to us on WhatsApp.'] },
    modifica: { nome: 'Date o dettagli cambiati', verde: true, it: ['Prenotazione aggiornata', 'Abbiamo aggiornato la prenotazione', 'La tua prenotazione è stata aggiornata', 'Ciao {nome}, abbiamo cambiato la tua prenotazione come d\'accordo. Questo riepilogo sostituisce quello precedente.\n\nSe qualcosa non torna, rispondi a questa email.'],
      en: ['Booking updated', 'We have updated your booking', 'Your booking has been updated', 'Hi {nome}, we have changed your booking as agreed. This summary replaces the previous one.\n\nIf anything looks wrong, just reply to this email.'] },
    rifiuto: { nome: 'Richiesta non accettata', it: ['Date non disponibili', 'Ci dispiace, {nome}', 'La tua richiesta di soggiorno', 'Grazie per averci scritto. Purtroppo per le date che hai chiesto non possiamo ospitarti.\n\nSe puoi spostarti di qualche giorno, rispondi a questa email con altre date: ti diciamo subito se siamo liberi.'],
      en: ['Dates not available', 'We are sorry, {nome}', 'Your stay request', 'Thank you for writing to us. Unfortunately we cannot host you on the dates you asked for.\n\nIf you can move your trip by a few days, reply to this email with other dates and we will let you know right away.'] },
    annullata: { nome: 'Prenotazione annullata', it: ['Prenotazione annullata', 'Ciao {nome}', 'La tua prenotazione è stata annullata', 'Ti confermiamo che la prenotazione qui sotto è stata annullata.\n\nSe vorrai tornare a trovarci, scrivici: saremo felici di ospitarti.'],
      en: ['Booking cancelled', 'Hi {nome}', 'Your booking has been cancelled', 'We confirm that the booking below has been cancelled.\n\nIf you would like to visit us another time, just write to us: we would be happy to host you.'] },
    bonifico: { nome: 'Dati per il bonifico', soldi: 'Importo da pagare', it: ['Dati per il bonifico', 'Ciao {nome}', 'Dati per il bonifico', 'Ecco i dati per il bonifico del tuo soggiorno.\n\nQuando l\'hai fatto, rispondi a questa email: appena arriva ti mandiamo la conferma.'],
      en: ['Bank transfer details', 'Hi {nome}', 'Bank transfer details', 'Here are the details for the bank transfer for your stay.\n\nOnce you have sent it, reply to this email: we will confirm as soon as it arrives.'] },
    pagamento: { nome: 'Pagamento ricevuto', verde: true, soldi: 'Importo ricevuto', it: ['Pagamento ricevuto', 'Grazie {nome}!', 'Abbiamo ricevuto il tuo pagamento', 'Ti confermiamo che il pagamento è arrivato.\n\nQuesta email non è un documento fiscale: la ricevuta te la diamo a parte.'],
      en: ['Payment received', 'Thank you {nome}!', 'We have received your payment', 'We confirm that your payment has arrived.\n\nThis email is not a tax document: you will receive the receipt separately.'] },
    rimborso: { nome: 'Rimborso: chiedi l\'IBAN', soldi: 'Importo del rimborso', it: ['Rimborso', 'Ciao {nome}', 'Il tuo rimborso', 'Ti restituiamo quanto hai pagato per il soggiorno con un bonifico.\n\nPer farlo ci servono l\'IBAN e il nome dell\'intestatario del conto: puoi rispondere a questa email. Non ci servono numeri di carta, codici o password.'],
      en: ['Refund', 'Hi {nome}', 'Your refund', 'We will refund what you paid for your stay by bank transfer.\n\nTo do so we need your IBAN and the name of the account holder: you can reply to this email. We do not need card numbers, codes or passwords.'] },
    rimborsato: { nome: 'Rimborso fatto', verde: true, soldi: 'Importo rimborsato', it: ['Rimborso inviato', 'Ciao {nome}', 'Il rimborso è partito', 'Abbiamo fatto il bonifico del rimborso. Di solito arriva in uno o due giorni lavorativi.\n\nSe non lo vedi, rispondi a questa email e controlliamo.'],
      en: ['Refund sent', 'Hi {nome}', 'Your refund is on its way', 'We have sent your refund by bank transfer. It usually arrives within one or two working days.\n\nIf you do not see it, reply to this email and we will check.'] },
    arrivo: { nome: 'Prima dell\'arrivo', verde: true, foto: 'hero-largo', it: ['Ci siamo quasi', 'Ti aspettiamo, {nome}!', 'Come arrivare e check-in online', 'Dalla A14 esci a Pedaso e sali verso Lapedona. Il bottone qui sotto apre la mappa sul punto esatto del cancello. Il parcheggio è privato, dentro la proprietà.\n\nPrima di partire compila il check-in online: la registrazione degli ospiti è obbligatoria per legge e bastano pochi minuti. Porta con te i documenti di tutti.\n\nA che ora pensi di arrivare? Basta rispondere a questa email.'],
      en: ['Almost there', 'See you soon, {nome}!', 'Directions and online check-in', 'Leave the A14 motorway at Pedaso and drive up towards Lapedona. The button below opens the map at the exact spot of our gate. Parking is private, inside the property.\n\nBefore you leave, please fill in the online check-in: registering guests is required by law and takes a few minutes. Please bring everyone\'s documents.\n\nWhat time do you expect to arrive? Just reply to this email.'] },
    saluti: { nome: 'Grazie e recensione', verde: true, foto: 'hero-largo', it: ['Grazie!', 'A presto, {nome}', 'Grazie per essere stati con noi', ''], en: ['Thank you!', 'See you again, {nome}', 'Thank you for staying with us', ''] },
    libero: { nome: 'Messaggio libero', it: ['', 'Ciao {nome}', 'Il tuo soggiorno al Terrazzo delle Rondini', ''], en: ['', 'Hi {nome}', 'Your stay at Il Terrazzo delle Rondini', ''] }
  };
  const TIPI = Object.fromEntries(Object.entries(T).map(([k, x]) => [k, { nome: x.nome, soldi: x.soldi ?? '' }]));
  const nome = (t, b) => t.replace(/{nome}/g, (b.nome ?? '').trim().split(/\s+/)[0]);

  // Testo e oggetto di partenza, da ritoccare prima di inviare
  function bozza(tipo, b, { l = lingua(b), imp = {} } = {}) {
    const t = T[tipo][l]; let testo = nome(t[3], b);
    if (tipo === 'saluti') { const r = saluti(b, l, imp.saluti, true).split('\n'); if (/^(ciao|hi|hello|buongiorno)\b.{0,40},?$/i.test(r[0])) r.shift(); if (/graziella\s*$/i.test(r.at(-1))) r.pop(); testo = r.join('\n\n').replace(/^./, c => c.toUpperCase()); }
    if (tipo === 'annullata' && b.pagato > 0) testo += l === 'en' ? '\n\nAs for what you have already paid, we will write to you separately.' : '\n\nPer quanto hai già pagato ti scriviamo a parte.';
    return { oggetto: `${t[2]} · Il Terrazzo delle Rondini`, testo };
  }

  const riga = (k, v) => v ? `<tr><td style="padding:10px 12px 10px 0;color:#566966;font-size:14px;width:36%;vertical-align:top;border-bottom:1px solid #e9e4da">${k}</td><td style="padding:10px 0;font-size:15px;font-weight:bold;color:#1e3331;border-bottom:1px solid #e9e4da">${v}</td></tr>` : '';
  const bottone = (href, t, pieno = true) => `<a href="${esc(href)}" style="display:inline-block;background:${pieno ? '#045050' : '#ffffff'};color:${pieno ? '#ffffff' : '#045050'};border:1px solid #045050;text-decoration:none;font-weight:bold;font-size:15px;line-height:20px;padding:12px 22px;border-radius:999px;margin:0 8px 10px 0">${esc(t)}</a>`;

  function righe(tipo, b, l, { importo, imp = {} }) {
    const i = (it, en) => l === 'en' ? en : it, r = [], a = imp.attivita ?? {}, n = notti(b), n_ = x => soldi(x, l); if (['saluti', 'libero'].includes(tipo)) return '';
    if (importo > 0 && T[tipo].soldi) r.push([{ bonifico: i('Importo', 'Amount'), pagamento: i('Importo ricevuto', 'Amount received'), rimborso: i('Importo del rimborso', 'Refund amount'), rimborsato: i('Importo rimborsato', 'Refunded amount') }[tipo], `<span style="font-size:19px;color:#045050">${n_(importo)}</span>`]);
    if (tipo === 'bonifico') r.push([i('Intestatario', 'Account holder'), esc(a.intestatario || a.proprietario)], ['IBAN', `<span style="font-family:Consolas,Menlo,monospace;font-size:15px;word-break:break-all">${esc((a.iban ?? '').replace(/\s/g, '').replace(/(.{4})(?=.)/g, '$1 '))}</span>`], [i('Banca', 'Bank'), esc(a.banca)], [i('Causale', 'Reference'), esc(`${i('Soggiorno', 'Stay')} ${b.nome}, ${breve(b.dal)} - ${breve(b.al)}`)]);
    r.push([i('Soluzione', 'Accommodation'), SOL[l][b.sol] ?? esc(b.sol)], [i('Arrivo', 'Arrival'), giorno(b.dal, l) + (['rifiuto', 'annullata', 'rimborso', 'rimborsato', 'pagamento', 'bonifico'].includes(tipo) ? '' : i(', dalle 15:00', ', from 3 pm'))], [i('Partenza', 'Departure'), giorno(b.al, l) + (['rifiuto', 'annullata', 'rimborso', 'rimborsato', 'pagamento', 'bonifico'].includes(tipo) ? '' : i(', entro le 10:00', ', by 10 am'))]);
    if (['ricevuta', 'conferma', 'modifica', 'arrivo'].includes(tipo)) r.push([i('Notti', 'Nights'), String(n)], [i('Ospiti', 'Guests'), b.ospiti ? esc(b.ospiti) + (b.bambini ? i(`, di cui ${b.bambini} ${b.bambini === 1 ? 'bambino' : 'bambini'}`, `, including ${b.bambini} ${b.bambini === 1 ? 'child' : 'children'}`) : '') : '']);
    if (tipo === 'ricevuta') r.push([i('Prezzo indicativo', 'Estimated price'), b.prezzo ? esc(b.prezzo) : b.totale > 0 ? n_(b.totale) : i('da confermare', 'to be confirmed')]);
    if (['conferma', 'modifica'].includes(tipo) && b.totale > 0 && !PORTALI[b.canale]) { r.push([i('Totale', 'Total'), n_(b.totale)]); if (b.pagato > 0) r.push([i('Già pagato', 'Already paid'), n_(b.pagato)], [i('Da saldare', 'Balance due'), n_(Math.max(0, b.totale - b.pagato))]); }
    if (tipo === 'pagamento' && b.totale > 0 && b.pagato >= importo) r.push([i('Totale soggiorno', 'Total for the stay'), n_(b.totale)], [i('Resta da saldare', 'Balance due'), n_(Math.max(0, b.totale - b.pagato))]);
    return r.map(x => riga(...x)).join('');
  }
  function bottoni(tipo, b, l, { imp = {}, checkin }) {
    const i = (it, en) => l === 'en' ? en : it, r = [];
    if (tipo === 'arrivo' && checkin) r.push(bottone(checkin, i('Compila il check-in online', 'Fill in the online check-in')));
    if (['conferma', 'modifica', 'arrivo'].includes(tipo)) r.push(bottone(MAPPA, i('Apri la mappa', 'Open the map'), tipo !== 'arrivo' || !checkin));
    if (tipo === 'saluti' && !PORTALI[b.canale]) r.push(bottone(imp.saluti?.link || RECENSIONI, i('Scrivi una recensione', 'Write a review')));
    if (tipo === 'rifiuto' || tipo === 'annullata') r.push(bottone(SITO, i('Guarda il sito', 'Visit our website'), false));
    return r.join('');
  }

  // "sito" cambia solo nell'anteprima del gestionale, che carica logo e foto da dove è aperto
  function guscio(titolo, dentro, { l = 'it', sito = SITO, foto = '', ante = '' } = {}) {
    return `<!DOCTYPE html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(titolo)}</title></head>
<body style="margin:0;padding:0;background:#f4f1ea;font-family:Helvetica,Arial,sans-serif;color:#1e3331">${ante ? `<div style="display:none;max-height:0;overflow:hidden">${esc(ante)}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e6e0d4">
<tr><td align="center" style="padding:26px 24px 20px"><a href="${SITO}"><img src="${sito}/img/logo.png" width="150" alt="Il Terrazzo delle Rondini, Bed &amp; Breakfast a Lapedona" style="display:block;width:150px;height:auto;border:0;color:#045050;font-size:18px"></a></td></tr>
${foto ? `<tr><td style="padding:0"><img src="${sito}/img/foto/${foto}.jpg" width="580" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>` : ''}${dentro}
<tr><td align="center" style="padding:22px 24px;background:#045050;color:#d3e4e1;font-size:13px;line-height:1.7"><b style="color:#ffffff">Il Terrazzo delle Rondini</b><br>Via Madonna Manù 51, 63823 Lapedona (FM)<br>
<a href="https://wa.me/393923584154" style="color:#ffffff">Alex 392 358 4154</a> &nbsp;·&nbsp; <a href="https://wa.me/393475910138" style="color:#ffffff">Graziella 347 591 0138</a><br><a href="${SITO}" style="color:#ffffff">ilterrazzodellerondini.it</a></td></tr>
</table></td></tr></table></body></html>`;
  }

  function html(tipo, b, o = {}) {
    const l = o.l ?? lingua(b), t = T[tipo], x = t[l], r = righe(tipo, b, l, o), bt = bottoni(tipo, b, l, o), foto = t.foto === 'stanza' ? FOTO[b.sol] : t.foto;
    const par = String(o.testo ?? '').trim().split(/\n{2,}/).filter(Boolean).map(p => `<p style="font-size:16px;line-height:1.6;margin:0 0 14px">${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
    const firma = /graziella\s*$/i.test(o.testo ?? '') ? '' : `<p style="font-size:16px;line-height:1.6;margin:18px 0 0">${l === 'en' ? 'Best wishes' : 'A presto'},<br><b>Alex ${l === 'en' ? 'and' : 'e'} Graziella</b></p>`;
    return guscio(o.oggetto ?? x[2], `<tr><td style="padding:28px 26px 26px">
${x[0] ? `<div style="display:inline-block;background:${t.verde ? '#e3f1ed' : '#f4eee2'};color:${t.verde ? '#045050' : '#6b4a1f'};font-weight:bold;font-size:13px;padding:6px 14px;border-radius:999px;margin-bottom:14px">${x[0]}</div>` : ''}
<div style="font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.25;color:#045050;margin-bottom:14px">${esc(nome(x[1], b))}</div>
${par}${r ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f1;border-radius:14px;margin:8px 0 20px"><tr><td style="padding:6px 18px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${r}</table></td></tr></table>` : ''}
${bt ? `<div style="margin:6px 0 0">${bt}</div>` : ''}${firma}</td></tr>`, { l, sito: o.sito, foto, ante: String(o.testo ?? '').split('\n')[0].slice(0, 120) });
  }
  // La stessa email senza grafica, per i programmi che non la mostrano e per non finire nello spam
  function semplice(tipo, b, o = {}) {
    const l = o.l ?? lingua(b), pulito = h => h.replace(/<\/td><td[^>]*>/g, ': ').replace(/<\/tr>/g, '\n').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const link = [...bottoni(tipo, b, l, o).matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map(m => `${pulito(m[2])}: ${pulito(m[1])}`).join('\n');
    return [nome(T[tipo][l][1], b), o.testo, pulito(righe(tipo, b, l, o)).trim(), link, `Alex ${l === 'en' ? 'and' : 'e'} Graziella\nIl Terrazzo delle Rondini, Via Madonna Manù 51, 63823 Lapedona (FM)\n${SITO}`].filter(x => x?.trim()).join('\n\n');
  }
  return { TIPI, PORTALI, SALUTI, SITO, MAPPA, RECENSIONI, bozza, html, semplice, saluti, lingua, guscio, riga, bottone, esc, giorno, soldi };
})();
if (typeof module !== 'undefined') module.exports = Email;
