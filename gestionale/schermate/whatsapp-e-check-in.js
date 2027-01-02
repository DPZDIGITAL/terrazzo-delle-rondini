/* ---------- WhatsApp e check-in online ---------- */
// Serve il prefisso: un cellulare italiano senza +39 lo riceve qui
const numeroWa = t => { const n = String(t ?? '').replace(/[^\d+]/g, ''); if (/^(\+|00)/.test(n)) return n.replace(/^(\+|00)/, ''); return /^3\d{8,9}$/.test(n) ? '39' + n : ''; };
const linkArrivo = a => `${location.origin}/checkin/#${a.gettone}`, perChi = b => MODELLI.filter(m => m.per.includes(b.stato));
async function arrivoDi(id) { if (PROVA) return { gettone: 'esempio', ospiti: [], inviato: null, ora: '' }; return Archivio.chiedi({ azione: 'arrivo-apri', id }); }
const testoWa = { i: 0, en: false, link: '' };
async function finestraWa(b, i = 0, en = !/^(italia|)$/i.test(b.paese.trim())) {
  const l = perChi(b), m = l[i], n = numeroWa(b.tel); Object.assign(testoWa, { i, en });
  apriF(`${testaF(`Messaggio a ${b.nome}`)}<div class="chips">${l.map((x, j) => `<button class="chip" data-a="wa-m" data-id="${b.id}" data-i="${j}" aria-pressed="${j === i}">${x.nome}</button>`).join('')}</div><div class="barraf"><div class="seg">${[['', 'Italiano'], ['1', 'Inglese']].map(([k, x]) => `<button data-a="wa-l" data-id="${b.id}" data-k="${k}" aria-pressed="${!!k === en}">${x}</button>`).join('')}</div></div><label class="c" for="wa-t"><span>Puoi cambiarlo prima di inviare</span><textarea id="wa-t" rows="8" data-n="${n}"></textarea></label><p id="r-esito" role="alert">${n ? '' : 'Manca il numero WhatsApp con il prefisso: puoi copiare il messaggio, oppure aggiungere il telefono con Modifica.'}</p><footer><button class="btn g" data-a="apri" data-id="${b.id}">Indietro</button><button class="btn g" data-a="wa-copia">Copia</button>${n ? `<a class="btn" id="wa-vai" data-id="${b.id}" data-t="${m.saluti ? 'saluti' : 'messaggio'}" data-n="${e(m.nome)}" target="_blank" rel="noopener noreferrer">Apri WhatsApp</a>` : ''}</footer>`);
  let link = ''; if (m[en ? 'en' : 'testo'].includes('{checkin}')) { $('wa-t').placeholder = 'Preparo il link…'; try { link = linkArrivo(await arrivoDi(b.id)); } catch (err) { if ($('r-esito')) $('r-esito').textContent = err.message; return; } if (!$('wa-t') || testoWa.i !== i || testoWa.en !== en) return; }
  $('wa-t').value = m.saluti ? Email.saluti(b, en ? 'en' : 'it', S.imp.saluti) : riempi(m[en ? 'en' : 'testo'], b, en, link); aggiornaWa();
}
function aggiornaWa() { if ($('wa-vai')) $('wa-vai').href = `https://wa.me/${$('wa-t').dataset.n}?text=${encodeURIComponent($('wa-t').value)}`; }
const DOCN = { IDELE: 'Carta d\'identità elettronica', IDENT: 'Carta d\'identità', PASOR: 'Passaporto', PATEN: 'Patente' }, luogoN = x => x ? e(x.n) + (x.p ? ` (${x.p})` : '') : '';
async function finestraArrivo(b) {
  apriF(`${testaF('Check-in online')}<p class="vuoto">Un momento…</p>`); let a; try { a = await arrivoDi(b.id); } catch (err) { return apriF(`${testaF('Check-in online')}<p class="allarme">${e(err.message)}</p>`); }
  const ok = a.ospiti.length, tardi = b.dal < piu(oggi(), -1), presto = b.dal > oggi();
  apriF(`${testaF('Check-in online')}<p>${ok ? `<b>${e(b.nome)}</b>: dati di ${plur(ok, 'ospite', 'ospiti')}, ricevuti il ${quando(a.inviato)}.${a.ora ? ` Arrivano verso le ${e(a.ora)}.` : ''}${ok !== b.ospiti ? ` Attenzione: nella prenotazione ${b.ospiti === 1 ? 'c\'è un ospite' : `ci sono ${b.ospiti} ospiti`}.` : ''}` : `Manda il link a <b>${e(b.nome)}</b>: compila i dati di tutti dal telefono, in italiano o in inglese.`}</p>
  ${ok ? a.ospiti.map(o => `<div class="stanza"><div><b>${e(o.cognome)} ${e(o.nome)}</b><small>${o.sesso === '1' ? 'Nato' : 'Nata'} il ${o.nato.split('-').reverse().join('/')}, ${luogoN(o.natoA ?? o.natoStato)}. Cittadinanza ${luogoN(o.cittadinanza)}. Residenza ${luogoN(o.resA ?? o.resStato)}.</small>${o.doc ? `<small>${DOCN[o.doc.tipo] ?? e(o.doc.tipo)} ${e(o.doc.numero)}, rilasciato in ${luogoN(o.doc.luogo)}</small>` : ''}</div></div>`).join('') : ''}
  ${b.schedina ? '<p class="bene">Documenti già inviati alla Questura.</p>' : copiabile('ar-link', 'Link personale', linkArrivo(a))}
  ${ok && !b.schedina ? `<p class="nt">All'arrivo confronta di persona i documenti con questi dati. Poi scarica il file e caricalo su Alloggiati Web, in Invio file, entro 24 ore${presto ? `. Il portale lo accetta solo dal giorno dell'arrivo, ${lunga(b.dal)}` : tardi ? '. L\'arrivo è di più di un giorno fa: il portale potrebbe rifiutare il file' : ''}.</p>` : ''}<p id="r-esito" role="alert"></p>
  <footer><button class="btn g" data-a="apri" data-id="${b.id}">Indietro</button>${b.schedina ? '' : `<button class="btn ${ok ? 'g' : ''}" data-a="wa-arrivo" data-id="${b.id}">Manda su WhatsApp</button>`}${ok ? `<button class="btn" data-a="ar-file" data-id="${b.id}">File per la Questura</button>` : ''}</footer>`);
}
function scaricaTesto(nome, testo) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([testo], { type: 'text/plain' })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
const mesiRegione = () => [0, -1, -2].map(i => { const d = D(oggi().slice(0, 7) + '-01'); d.setMonth(d.getMonth() + i); const k = iso(d).slice(0, 7); return [k, `${MESI[d.getMonth()]} ${k.slice(0, 4)}`]; });
let manuale = false;
function modulo(b, o = {}) {
  const x = b || { nome: '', tel: '', email: '', paese: 'Italia', canale: CANALI.telefono && !CANALI.telefono.spento ? 'telefono' : Object.keys(CANALI)[0], sol: o.sol || 'nido', dal: o.dal || oggi(), al: o.al || piu(o.dal || oggi(), 2), ospiti: +o.osp || 2, bambini: 0, stato: 'confermata', pagato: 0, note: '' };
  manuale = !!b;
  apriF(`${testaF(b ? 'Modifica prenotazione' : 'Nuova prenotazione')}<form id="mod" data-id="${b?.id || ''}"><div class="due">${campo('m-nome', 'Nome e cognome', x.nome, 'text', 'required')}<label class="c" for="m-canale"><span>Da dove arriva</span>${sel('m-canale', Object.entries(CANALI).filter(([k, c]) => !c.spento || k === x.canale).map(([k, c]) => [k, c.nome]), x.canale)}</label>${campo('m-tel', 'Telefono', x.tel, 'tel')}${campo('m-email', 'Email', x.email, 'email')}<label class="c" for="m-sol"><span>Soluzione</span>${sel('m-sol', Object.entries(SOLUZIONI).map(([k, s]) => [k, `${s.nome} (max ${s.max})`]), x.sol)}</label>${campo('m-paese', 'Paese', x.paese)}${campo('m-dal', 'Arrivo', x.dal, 'date', 'required')}${campo('m-al', 'Partenza', x.al, 'date', 'required')}${campo('m-osp', 'Ospiti', x.ospiti, 'number', 'min="1" max="8" required')}${campo('m-bam', 'Di cui bambini', x.bambini, 'number', 'min="0" max="7"')}${campo('m-tot', 'Totale in €', x.totale ?? '', 'number', 'min="0" required')}${campo('m-pag', 'Già pagato in €', x.pagato, 'number', 'min="0"')}</div><label class="c" for="m-stato"><span>Stato</span>${sel('m-stato', [['confermata', 'Confermata'], ['richiesta', 'Da confermare'], ...(b ? [['annullata', 'Annullata']] : [])], x.stato)}</label><label class="c" for="m-note"><span>Note</span><textarea id="m-note" rows="2">${e(x.note)}</textarea></label><p id="m-esito"></p><footer><button class="btn g" type="button" data-a="via">Annulla</button><button class="btn" type="submit" id="m-salva">Salva</button></footer></form>`);
  if (b?.cal) for (const k of ['sol', 'dal', 'al']) $(`m-${k}`).disabled = true;
  verifica();
}
function verifica() {
  const dal = $('m-dal').value, al = $('m-al').value, k = $('m-sol').value, o = +$('m-osp').value, es = $('m-esito'), id = $('mod').dataset.id;
  let t = '', male = false;
  if (!dal || !al || al <= dal) { t = 'La partenza deve essere dopo l\'arrivo.'; male = true; }
  else {
    const p = prezzoTotale(k, o, dal, al); if (!manuale) $('m-tot').value = p;
    const c = $('m-stato').value === 'annullata' ? [] : conflitti(k, dal, al, id);
    if (o > SOLUZIONI[k].max) { t = `${SOLUZIONI[k].nome} ospita al massimo ${SOLUZIONI[k].max} persone.`; male = true; }
    else if (c.length) { t = `Già occupato da ${c[0].nome}, ${breve(c[0].dal)} – ${breve(c[0].al)}.`; male = $('m-stato').value === 'confermata'; }
    else t = `Libero. ${plur(diff(dal, al), 'notte', 'notti')}, da listino ${euro(p)}.`;
  }
  es.textContent = t; es.className = male ? 'allarme' : 'bene'; $('m-salva').disabled = male;
}

