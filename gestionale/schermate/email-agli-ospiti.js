/* ---------- Email agli ospiti ---------- */
const posta_ = b => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(b.email ?? ''), lett = { tipo: '', l: 'it' };
// Il tipo più probabile in questo momento
const tipoPer = b => b.stato === 'richiesta' ? 'ricevuta' : b.stato === 'annullata' ? 'annullata' : b.al <= oggi() ? 'saluti' : (b.msg ?? []).some(m => m.c === 'email' && m.t === 'conferma' && m.e === 'inviata') ? 'arrivo' : 'conferma';
// Dopo una conferma, un rifiuto o un cambio di date l'email è già pronta da inviare
const proponi = (id, tipo) => { const b = cerca(id); if (b && posta_(b) && !b.cal && b.al >= oggi()) finestraEmail(b, tipo); };
function finestraEmail(b, tipo = tipoPer(b), l = Email.lingua(b)) {
  const t = Email.TIPI[tipo], d = Email.bozza(tipo, b, { l, imp: S.imp }), ok = posta_(b), iban = tipo === 'bonifico' && !S.imp.attivita.iban?.trim(), resta = Math.max(0, b.totale - b.pagato); Object.assign(lett, { tipo, l });
  const gia = (b.msg ?? []).filter(m => m.c === 'email' && m.t === tipo && m.e === 'inviata').at(-1), ferma = !ok ? 'Manca l\'email: aggiungila con Modifica, oppure copia il testo.' : iban ? 'Manca l\'IBAN: scrivilo nella sezione Attività, in Banca e assicurazione.' : '';
  apriF(`${testaF(`Email a ${b.nome}`)}<div class="lettera"><div class="colonna"><label class="c" for="em-tipo"><span>Tipo di email</span>${sel('em-tipo', Object.entries(Email.TIPI).map(([k, x]) => [k, x.nome]), tipo, `data-id="${b.id}"`)}</label><div class="seg">${[['it', 'Italiano'], ['en', 'Inglese']].map(([k, x]) => `<button type="button" data-a="em-l" data-id="${b.id}" data-k="${k}" aria-pressed="${k === l}">${x}</button>`).join('')}</div>
  ${ok ? `<p class="nota">Arriva a ${e(b.email)}${gia ? `. Già inviata il ${quando(gia.q)}` : ''}${tipo === 'ricevuta' && b.canale === 'sito' ? '. Dal sito parte già da sola' : ''}.</p>` : ''}${t.soldi ? campo('em-imp', `${t.soldi} in €`, (tipo === 'bonifico' ? resta : b.pagato) || '', 'number', 'min="0.01" step="0.01" inputmode="decimal"') : ''}${campo('em-ogg', 'Oggetto', d.oggetto, 'text', 'maxlength="200"')}<label class="c" for="em-testo"><span>Testo, puoi cambiarlo</span><textarea id="em-testo" rows="9" maxlength="5000">${e(d.testo)}</textarea></label></div>
  <iframe id="em-vista" title="Anteprima dell'email" sandbox=""></iframe></div><p id="r-esito" role="alert"${ferma ? ' class="allarme"' : ''}>${ferma}</p><footer><button class="btn g" data-a="apri" data-id="${b.id}">Indietro</button><button class="btn g" data-a="em-copia">Copia il testo</button>${ferma ? '' : `<button class="btn" data-a="em-invia" data-id="${b.id}">Invia email</button>`}</footer>`); lett.b = b; aspetto(true);
}
let pausa;
function aspetto(subito) { clearTimeout(pausa); pausa = setTimeout(() => { const f = $('em-vista'); if (f) f.srcdoc = Email.html(lett.tipo, lett.b, { l: lett.l, oggetto: $('em-ogg').value, testo: $('em-testo').value, importo: +$('em-imp')?.value || null, imp: S.imp, checkin: `${Email.SITO}/checkin/`, sito: location.origin }); }, subito ? 0 : 400); }
const esitoMsg = m => m.c !== 'email' ? '' : m.e === 'inviata' ? '<span class="stato s-ok">Inviata</span>' : m.e === 'errore' ? '<span class="stato s-no">Non partita</span>' : Date.now() - Date.parse(m.q) < 18e4 ? '<span class="stato s-attesa">In partenza</span>' : '<span class="stato s-attesa">Da verificare in Gmail</span>';
const storico = b => b.msg?.length ? `<h3>Messaggi mandati</h3>${[...b.msg].reverse().slice(0, 8).map(m => `<div class="stanza"><div><b>${e(m.c === 'email' ? Email.TIPI[m.t]?.nome ?? m.o : m.o)}</b><small>${m.c === 'email' ? 'Email' : m.c === 'whatsapp' ? 'Aperto su WhatsApp' : 'Saluti'}, ${quando(m.q)}${m.da ? `, ${e(m.da)}` : ''}</small></div>${esitoMsg(m)}${m.c === 'nessuno' ? '' : `<button class="link" data-a="msg-apri" data-id="${m.id}">Leggi</button>`}</div>`).join('')}` : '';
// Segna un messaggio mandato fuori da qui. Nella versione di prova resta solo nel browser.
async function segna(id, canale, tipo, oggetto, testo = '') {
  if (PROVA) { const b = cerca(id); (b.msg ??= []).push({ id: nid(), c: canale, t: tipo, o: oggetto, e: 'inviata', q: new Date().toISOString(), da: 'Alex' }); salva(); return disegna(); }
  try { await Archivio.chiedi({ azione: 'messaggio-segna', id, canale, tipo, oggetto, testo }); Archivio.rileggi(); } catch (err) { avviso(err.message); }
}

