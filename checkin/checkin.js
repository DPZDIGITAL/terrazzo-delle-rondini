// Check-in online: l'ospite arriva dal link personale e manda i dati per la registrazione obbligatoria.
// Niente resta sul telefono: se si chiude la pagina prima di inviare, i dati si riscrivono.
(() => {
  const m = document.getElementById('m'), gettone = location.hash.slice(1), IT = '100000100';
  const TESTI = {
    it: { nido: 'Stanza Nido', volo: 'Stanza Volo', due: 'Stanze Nido e Volo', app: 'Appartamento', ciao: n => `Ciao ${n}, benvenuti!`, intro: 'In Italia chi ospita deve registrare tutti gli ospiti. Compilate qui i dati con calma: all\'arrivo ci mostrate solo i documenti.', arrivo: 'Arrivo', partenza: 'Partenza', casa: 'Soggiorno', dalle: 'dalle 13:00', entro: 'entro le 10:00',
      ospite: n => `Ospite ${n}`, capo: 'Chi presenta il documento, maggiorenne', togli: 'Togli', cognome: 'Cognome', nome: 'Nome', sesso: 'Sesso sul documento', M: 'Maschio', F: 'Femmina', nato: 'Data di nascita', natoStato: 'Stato di nascita', natoA: 'Comune di nascita', citt: 'Cittadinanza', resStato: 'Stato di residenza', resA: 'Comune di residenza', doc: 'Documento', num: 'Numero del documento', ril: 'Rilasciato in', rilC: 'Comune che lo ha rilasciato', rilN: 'Per passaporto e patente va bene il comune della Questura o della Motorizzazione.',
      IDELE: 'Carta d\'identità elettronica', IDENT: 'Carta d\'identità cartacea', PASOR: 'Passaporto', PATEN: 'Patente di guida', aggiungi: 'Aggiungi un ospite', insieme: 'Viaggiate come', famiglia: 'Famiglia o coppia', gruppo: 'Gruppo di amici', viaggio: 'Il vostro viaggio', ora: 'A che ora pensate di arrivare?', motivo: 'Motivo del viaggio', mezzo: 'Come arrivate', scegli: 'Scegli', scrivi: 'Scrivi le prime lettere', niente: 'Nessun comune trovato', fino: a => `fino al ${a}`,
      privacy: 'Usiamo questi dati solo per la comunicazione obbligatoria alla Questura (art. 109 TULPS) e per le statistiche turistiche della Regione Marche. Li vediamo solo noi e li cancelliamo 45 giorni dopo la partenza. Per qualsiasi richiesta: ilterrazzodellerondini@gmail.com.', cons: 'Ho letto come vengono usati i dati e confermo che sono corretti.', invia: 'Invia i dati', invio: 'Invio in corso…', manca: 'Controllate i campi segnati in rosso.', grazie: 'Grazie, è tutto pronto!', fatto: n => `Abbiamo ricevuto i dati di ${n === 1 ? 'un ospite' : n + ' ospiti'}. All'arrivo portate i documenti di tutti: dobbiamo vederli di persona.`, gia: 'Avete già inviato i dati. Se dovete correggere qualcosa potete compilarli di nuovo: sostituiscono i precedenti.', rifai: 'Compila di nuovo', chiuso: 'La registrazione è già stata completata. Ci vediamo in casa!', errore: 'Link non valido', rete: 'Non riesco a collegarmi. Controllate la connessione e riprovate.' },
    en: { nido: 'Nido room', volo: 'Volo room', due: 'Nido and Volo rooms', app: 'Apartment', ciao: n => `Hi ${n}, welcome!`, intro: 'In Italy hosts must register every guest. Fill in the details here at your own pace: on arrival you only need to show us your documents.', arrivo: 'Arrival', partenza: 'Departure', casa: 'Your stay', dalle: 'from 1 pm', entro: 'by 10 am',
      ospite: n => `Guest ${n}`, capo: 'The adult whose ID we register', togli: 'Remove', cognome: 'Surname', nome: 'First name', sesso: 'Sex as on the document', M: 'Male', F: 'Female', nato: 'Date of birth', natoStato: 'Country of birth', natoA: 'Town of birth', citt: 'Citizenship', resStato: 'Country of residence', resA: 'Town of residence', doc: 'Document', num: 'Document number', ril: 'Issued in', rilC: 'Town that issued it', rilN: '',
      IDELE: 'Electronic identity card', IDENT: 'Paper identity card', PASOR: 'Passport', PATEN: 'Driving licence', aggiungi: 'Add a guest', insieme: 'You are travelling as', famiglia: 'Family or couple', gruppo: 'Group of friends', viaggio: 'Your trip', ora: 'What time do you expect to arrive?', motivo: 'Reason for the trip', mezzo: 'How you are travelling', scegli: 'Choose', scrivi: 'Type the first letters', niente: 'No town found', fino: a => `until ${a}`,
      privacy: 'We use these details only for the mandatory report to the Italian police (art. 109 TULPS) and for the Marche region tourism statistics. Only we can see them, and we delete them 45 days after departure. Any request: ilterrazzodellerondini@gmail.com.', cons: 'I have read how the data is used and confirm that it is correct.', invia: 'Send', invio: 'Sending…', manca: 'Please check the fields marked in red.', grazie: 'Thank you, all set!', fatto: n => `We received the details of ${n === 1 ? 'one guest' : n + ' guests'}. Please bring everyone's documents: we have to see them in person.`, gia: 'You have already sent your details. If something needs correcting you can fill them in again: they replace the previous ones.', rifai: 'Fill in again', chiuso: 'Registration is already complete. See you at the house!', errore: 'This link is not valid', rete: 'Cannot connect. Please check your connection and try again.' }
  };
  const INGLESE = { 'Non Specificato': 'Prefer not to say', Balneare: 'Seaside', Culturale: 'Culture', Enogastronomico: 'Food and wine', 'Escursionistico/Naturalistico': 'Nature and hiking', Cicloturismo: 'Cycling', 'Sportivo/Fitness': 'Sport', Religioso: 'Religious', 'Congressuale/Affari': 'Business', 'Altro motivo': 'Other', Auto: 'Car', Treno: 'Train', Aereo: 'Plane', Moto: 'Motorbike', 'Caravan/Autocaravan': 'Camper', Pullman: 'Coach', Bicicletta: 'Bicycle', 'Altro mezzo': 'Other' };
  let lingua = /^it/i.test(navigator.language) ? 'it' : 'en', t = TESTI[lingua], info = null, n = 1, vista = '', errore = '', salvati = null, quanti = 0;
  const e = x => String(x ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), $ = i => document.getElementById(i);
  async function chiama(azione, x = {}) {
    let r; try { r = await fetch('/api/gestionale', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'omit', body: JSON.stringify({ azione, gettone, ...x }), signal: AbortSignal.timeout(20000) }); } catch { throw new Error(t.rete); }
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.errore || t.rete), { stato: r.status }); return d;
  }
  const data = g => new Date(g + 'T12:00').toLocaleDateString(lingua === 'it' ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const paese = s => { const k = s.n.toLowerCase().replace(/(^|[\s'(.-])\p{L}/gu, c => c.toUpperCase()); return k; };
  const campo = (id, nome, tipo = 'text', x = '') => `<label class="c" for="${id}"><span>${nome}</span><input id="${id}" type="${tipo}" required ${x}></label>`;
  const stati = (id, nome) => `<label class="c" for="${id}"><span>${nome}</span><select id="${id}" required data-stato><option value="">${t.scegli}</option><option value="${IT}">Italia</option>${info.stati.filter(s => s.c !== IT).map(s => `<option value="${s.c}">${e(paese(s))}</option>`).join('')}</select></label>`;
  const comune = (id, nome, nota = '') => `<div class="c" data-se="${id}" hidden><label for="${id}"><span class="et">${nome}</span></label><input id="${id}" type="text" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="${id}-l" placeholder="${t.scrivi}" data-comune><div class="elenco" id="${id}-l" role="listbox" hidden></div>${nota ? `<small class="nota">${nota}</small>` : ''}</div>`;
  const radio = (nome, voci) => `<div class="scelte">${voci.map(([k, x]) => `<label><input type="radio" name="${nome}" value="${k}" required>${x}</label>`).join('')}</div>`;
  const ospite = i => `<section class="carta" data-osp="${i}"><div class="testa"><div><h2>${t.ospite(i + 1)}</h2>${i ? '' : `<span class="nota">${t.capo}</span>`}</div>${i && i === n - 1 ? `<button type="button" class="link" data-a="togli">${t.togli}</button>` : ''}</div><div class="due">
    ${campo(`cognome${i}`, t.cognome, 'text', 'maxlength="50" autocapitalize="words"')}${campo(`nome${i}`, t.nome, 'text', 'maxlength="30" autocapitalize="words"')}
    <fieldset class="c"><legend>${t.sesso}</legend>${radio(`sesso${i}`, [['1', t.M], ['2', t.F]])}</fieldset>${campo(`nato${i}`, t.nato, 'date', `min="1901-01-01" max="${info.dal}"`)}
    ${stati(`natoStato${i}`, t.natoStato)}${comune(`natoA${i}`, t.natoA)}${stati(`cittadinanza${i}`, t.citt)}${stati(`resStato${i}`, t.resStato)}${comune(`resA${i}`, t.resA)}
    ${i ? '' : `<label class="c" for="docTipo"><span>${t.doc}</span><select id="docTipo" required><option value="">${t.scegli}</option>${info.documenti.map(d => `<option value="${d}">${t[d]}</option>`).join('')}</select></label>${campo('docNumero', t.num, 'text', 'maxlength="24" autocapitalize="characters" autocomplete="off"')}${stati('docStato', t.ril)}${comune('docLuogo', t.rilC, t.rilN)}`}</div></section>`;
  const sel = (id, nome, voci) => `<label class="c" for="${id}"><span>${nome}</span><select id="${id}">${voci.map(x => `<option value="${e(x)}">${e(lingua === 'it' ? x === 'Non Specificato' ? 'Preferisco non dirlo' : x : INGLESE[x] ?? x)}</option>`).join('')}</select></label>`;

  function disegna() {
    document.documentElement.lang = lingua; document.querySelectorAll('.lingue button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === lingua));
    if (vista === 'errore') return m.innerHTML = `<h1>${t.errore}</h1><p>${e(errore)}</p>`; if (!info) return;
    const sog = `<div class="sog"><div><span>${t.casa}</span><b>${t[info.sol]}</b></div><div><span>${t.arrivo}</span><b>${data(info.dal)}</b><span>${t.dalle}</span></div><div><span>${t.partenza}</span><b>${data(info.al)}</b><span>${t.entro}</span></div></div>`;
    if (vista === 'grazie') return m.innerHTML = `<h1>${t.grazie}</h1><p>${t.fatto(quanti)}</p>${sog}`;
    if (vista === 'gia') return m.innerHTML = `<h1>${t.ciao(e(info.nome))}</h1><p>${info.chiuso ? t.chiuso : t.gia}</p>${sog}${info.chiuso ? '' : `<button type="button" class="btn g" data-a="rifai">${t.rifai}</button>`}`;
    m.innerHTML = `<h1>${t.ciao(e(info.nome))}</h1><p>${t.intro}</p>${sog}<form id="f" novalidate>${[...Array(n)].map((_, i) => ospite(i)).join('')}
      ${n < info.max ? `<p><button type="button" class="btn g" data-a="piu">${t.aggiungi}</button></p>` : ''}
      <section class="carta"><div class="testa"><h2>${t.viaggio}</h2></div><div class="due">${n > 1 ? `<fieldset class="c tutta"><legend>${t.insieme}</legend>${radio('insieme', [['famiglia', t.famiglia], ['gruppo', t.gruppo]])}</fieldset>` : ''}<label class="c" for="ora"><span>${t.ora}</span><input id="ora" type="time"></label>${sel('mezzo', t.mezzo, info.mezzi)}${sel('motivo', t.motivo, info.motivi)}</div></section>
      <p class="nota">${t.privacy}</p><label class="cons"><input type="checkbox" id="cons" required><span>${t.cons}</span></label><div class="fine"><p class="male" id="esito" role="alert" hidden></p><button class="btn" id="invia">${t.invia}</button></div></form>`;
    rimetti();
  }
  // Cambiando lingua o numero di ospiti la pagina si ridisegna: quello che era scritto torna al suo posto
  const leggi = () => { const r = {}; m.querySelectorAll('input,select').forEach(x => { if (x.type === 'radio') { if (x.checked) r['@' + x.name] = x.value; } else r[x.id] = x.type === 'checkbox' ? x.checked : [x.value, x.dataset.c]; }); return r; };
  function rimetti() { if (salvati) for (const [k, x] of Object.entries(salvati)) { if (k[0] === '@') { const y = m.querySelector(`[name="${k.slice(1)}"][value="${x}"]`); if (y) y.checked = true; } else if ($(k)) { if (typeof x === 'boolean') $(k).checked = x; else { $(k).value = x[0]; if (x[1]) $(k).dataset.c = x[1]; } } } m.querySelectorAll('[data-stato]').forEach(mostra); }
  const COPPIE = { natoStato: 'natoA', resStato: 'resA', docStato: 'docLuogo' };
  function mostra(s) { const k = s.id.match(/^(\D+)(\d*)$/), id = COPPIE[k[1]] && COPPIE[k[1]] + k[2], box = id && m.querySelector(`[data-se="${id}"]`); if (!box) return; box.hidden = s.value !== IT; $(id).required = !box.hidden; }

  let attesa, giro = 0;
  function cerca(x) {
    clearTimeout(attesa); delete x.dataset.c; const l = $(x.id + '-l'), q = x.value.trim(), mio = ++giro; if (q.length < 2) { l.hidden = true; x.setAttribute('aria-expanded', false); return; }
    attesa = setTimeout(async () => {
      let r; try { r = (await chiama('luoghi', { cerca: q })).luoghi; } catch (err) { l.innerHTML = `<p>${e(err.message)}</p>`; l.hidden = false; return; } if (mio !== giro) return;
      if (!x.id.startsWith('natoA')) r = r.filter(c => !c.f);
      l.innerHTML = r.map(c => `<button type="button" role="option" data-c="${c.c}">${e(paese(c))} <small>(${c.p}${c.f ? `, ${t.fino(c.f)}` : ''})</small></button>`).join('') || `<p>${t.niente}</p>`; l.hidden = false; x.setAttribute('aria-expanded', true);
    }, 220);
  }
  const chiudi = x => { const l = $(x.id + '-l'); l.hidden = true; x.setAttribute('aria-expanded', false); };
  m.addEventListener('input', ev => { ev.target.removeAttribute('aria-invalid'); if ('comune' in ev.target.dataset) cerca(ev.target); });
  m.addEventListener('change', ev => { if ('stato' in ev.target.dataset) { mostra(ev.target); const i = ev.target.id.match(/^natoStato(\d+)$/)?.[1]; if (i) for (const k of ['cittadinanza', 'resStato']) if (!$(k + i).value) { $(k + i).value = ev.target.value; mostra($(k + i)); } } });
  m.addEventListener('keydown', ev => { const c = ev.target.closest('.c'), l = c?.querySelector('.elenco'); if (!l || l.hidden) return; const b = [...l.querySelectorAll('button')], i = b.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown') { ev.preventDefault(); b[Math.min(i + 1, b.length - 1)]?.focus(); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); (b[i - 1] ?? c.querySelector('input')).focus(); } else if (ev.key === 'Escape') { c.querySelector('input').focus(); chiudi(c.querySelector('input')); } else if (ev.key === 'Enter' && i < 0) { ev.preventDefault(); b[0]?.click(); } });
  m.addEventListener('focusout', ev => { const c = ev.target.closest('.c'), x = c?.querySelector('[data-comune]'); if (x && !c.contains(ev.relatedTarget)) setTimeout(() => x.isConnected && !c.contains(document.activeElement) && chiudi(x), 150); });
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.l) { if (m.querySelector('form')) salvati = leggi(); lingua = b.dataset.l; t = TESTI[lingua]; disegna(); }
    else if (b.dataset.c) { const x = b.closest('.c').querySelector('input'); x.value = b.firstChild.textContent.trim(); x.dataset.c = b.dataset.c; x.removeAttribute('aria-invalid'); chiudi(x); x.focus(); }
    else if (b.dataset.a === 'piu' || b.dataset.a === 'togli') { salvati = leggi(); n += b.dataset.a === 'piu' ? 1 : -1; disegna(); if (b.dataset.a === 'piu') $(`cognome${n - 1}`).focus(); }
    else if (b.dataset.a === 'rifai') { vista = ''; disegna(); }
  });
  m.addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target, es = $('esito'), b = $('invia'); es.hidden = true;
    const male = [...f.querySelectorAll('input,select')].filter(x => !x.closest('[hidden]') && (!x.checkValidity() || ('comune' in x.dataset && !x.dataset.c))); f.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    if (male.length) { male.forEach(x => x.setAttribute('aria-invalid', true)); es.textContent = t.manca; es.hidden = false; return male[0].focus(); }
    const v = k => $(k)?.value.trim() ?? '', r = k => f.querySelector(`[name="${k}"]:checked`)?.value, c = (s, k) => v(s) === IT ? $(k).dataset.c : '';
    const ospiti = [...Array(n)].map((_, i) => ({ cognome: v(`cognome${i}`), nome: v(`nome${i}`), sesso: r(`sesso${i}`), nato: v(`nato${i}`), natoStato: v(`natoStato${i}`), natoA: c(`natoStato${i}`, `natoA${i}`), cittadinanza: v(`cittadinanza${i}`), resStato: v(`resStato${i}`), resA: c(`resStato${i}`, `resA${i}`), ...(!i && { docTipo: v('docTipo'), docNumero: v('docNumero'), docLuogo: c('docStato', 'docLuogo') || v('docStato') }) }));
    b.disabled = true; b.textContent = t.invio;
    try { quanti = (await chiama('arrivo-invia', { ospiti, insieme: r('insieme'), ora: v('ora'), motivo: v('motivo'), mezzo: v('mezzo'), consenso: $('cons').checked })).ospiti; salvati = null; vista = 'grazie'; disegna(); scrollTo(0, 0); }
    catch (err) { es.textContent = err.message; es.hidden = false; b.disabled = false; b.textContent = t.invia; }
  });
  addEventListener('hashchange', () => location.reload());
  chiama('arrivo').then(d => { info = d; n = Math.min(d.max, Math.max(1, d.ospiti)); vista = d.inviati || d.chiuso ? 'gia' : ''; disegna(); }, err => { vista = 'errore'; errore = err.message; disegna(); });
})();
