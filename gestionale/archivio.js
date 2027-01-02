// Entrata con password e archivio condiviso, solo per la versione vera (vedi PROVA in dati.js).
// S è quello che si vede; "base" è l'ultimo stato confermato dal server. Si inviano solo le differenze tra i due.
const Archivio = (() => {
  const API = '/api/gestionale', el = id => document.getElementById(id);
  let base = null, versione = null, utente = null, gente = [], muse = 0, auto = null, timer = null, invio = null, attesa = 0, ridisegna = () => {}, dillo = () => {}, daDisegnare = false;

  const prepara = d => {
    const s = vuoto(); for (const k of ['pren', 'fare', 'spese', 'guadagni']) s[k] = d[k] ?? [];
    for (const k of ['sito', 'online', 'imp', 'stato']) Object.assign(s[k], d[k]);
    s.widget = completa(d.widget ?? []); s.grafica = 2; return s;
  };
  const pendenti = () => { if (!base) return {}; const { posta, online, ...m } = differenze(base, S); return m; };
  const sospeso = () => !!invio || Object.keys(pendenti()).length > 0;
  const rete = t => { el('rete').textContent = t; el('rete').hidden = !t; };

  async function chiama(corpo, dove = API) {
    const r = await fetch(dove + (corpo || !versione ? '' : `?versione=${encodeURIComponent(versione)}`), { method: corpo ? 'POST' : 'GET', body: corpo && JSON.stringify(corpo), headers: corpo ? { 'content-type': 'application/json' } : {}, credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(/^(calendario|documento)-|^(invia|auto)$/.test(corpo?.azione) ? 60000 : 20000) });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.errore || 'Il server non risponde.'), { stato: r.status }); return d;
  }
  // Riparte dai dati del server e ci rimette sopra le modifiche fatte qui e non ancora salvate.
  function accogli(d, mie) {
    if (d.uguale) return; if (muse !== (muse = d.muse ?? 0)) daDisegnare = true; if (auto !== (auto = d.auto ?? null)) daDisegnare = true; const prima = S && canone(S); base = prepara(d.stato); versione = d.versione; utente = d.utente; gente = d.gente; S = unisci(base, mie); presenze();
    if (prima !== canone(S)) daDisegnare = true; mostra();
  }
  // Mentre qualcuno sta scrivendo in una pagina il ridisegno aspetta, altrimenti perderebbe il testo.
  function mostra() { if (daDisegnare && !document.activeElement?.matches('#vista :is(input,textarea,select)')) { daDisegnare = false; ridisegna(); } }

  function salva() { clearTimeout(timer); timer = setTimeout(spedisci, 500); }
  async function spedisci() {
    clearTimeout(timer); if (invio) return invio; const m = pendenti(); if (!Object.keys(m).length) return true;
    const inviato = structuredClone(S);
    invio = (async () => {
      try { const d = await chiama({ azione: 'salva', modifiche: m }), { posta, online, ...nuove } = differenze(inviato, S); accogli(d, nuove); attesa = 0; rete(''); return true; }
      catch (err) { return await guasto(err, m); }
    })();
    const ok = await invio; invio = null; if (ok && Object.keys(pendenti()).length) salva(); return ok;
  }
  async function guasto(err, m) {
    if (err.stato === 401) { rete(''); mostraIngresso('entra', 'La sessione è scaduta: entra di nuovo, le ultime modifiche sono ancora qui.'); return false; }
    // Rifiutata dal server (per esempio date appena occupate dall'altra persona): si riprendono i dati aggiornati.
    if ([400, 409, 413].includes(err.stato)) try {
      const resto = pendenti(); if (err.stato === 409) { delete resto.pren; delete resto.fare; } else for (const k in m) delete resto[k];
      versione = null; accogli(await chiama(), resto); rete(''); dillo(`Non salvato: ${err.message}`); return true;
    } catch { /* senza rete: si riprova sotto */ }
    if (err.stato === 403) { mostraIngresso('entra', err.message); return false; }
    attesa = Math.min(60, attesa * 2 || 3); rete('Modifiche non ancora salvate: riprovo appena torna la connessione.'); clearTimeout(timer); timer = setTimeout(spedisci, attesa * 1000); return false;
  }
  async function aggiorna() {
    if (!base || invio || el('ingresso').open || document.hidden) return; if (Object.keys(pendenti()).length) return spedisci();
    const quando = versione; try { const d = await chiama(); if (!invio && versione === quando) accogli(d, pendenti()); else mostra(); mostra(); } catch (err) { if ([401, 403].includes(err.stato)) await guasto(err, {}); }
  }

  /* ---------- Entrata ---------- */
  const campo = (id, nome, tipo, auto, extra = '') => `<label class="c" for="${id}"><span>${nome}</span><input id="${id}" type="${tipo}" autocomplete="${auto}" required ${extra}></label>`;
  const nuovaPw = campo('in-pw', 'Nuova password, almeno 8 caratteri', 'password', 'new-password', 'minlength="8"') + campo('in-pw2', 'Ripeti la password', 'password', 'new-password', 'minlength="8"');
  const PASSI = {
    entra: ['Entra nel gestionale', campo('in-email', 'Email', 'email', 'username') + campo('in-pw', 'Password', 'password', 'current-password'), 'Entra', '<button type="button" class="link" data-passo="dimenticata">Password dimenticata?</button>'],
    codice: ['Controlla la tua email', '<p>È la prima volta che entri da questo dispositivo. Ti abbiamo mandato un codice di 6 cifre: scrivilo qui. Dalla prossima volta non servirà.</p>' + campo('in-codice', 'Codice', 'text', 'one-time-code', 'inputmode="numeric" maxlength="9"'), 'Entra', '<div><button type="button" class="link" data-altro>Mandami un altro codice</button></div><div><button type="button" class="link" data-passo="entra">Torna indietro</button></div>'],
    dimenticata: ['Password dimenticata', '<p>Chiedi un nuovo link all\'altro amministratore: lo crea dalla sezione Utenti e te lo manda. Vale 24 ore.</p>', '', '<button type="button" class="link" data-passo="entra">Torna indietro</button>'],
    invito: ['Il tuo accesso al gestionale', '<p>Ciao <b id="in-nome"></b>, scegli la tua password. Entrerai con <b id="in-chi"></b>.</p>' + nuovaPw, 'Salva ed entra', '']
  };
  let passo = 'entra', gettone = null, prima = null;
  function mostraIngresso(p, nota = '') {
    passo = p; if (p !== 'codice') prima = null; const [t, campi, tasto, sotto] = PASSI[p], d = el('ingresso');
    d.innerHTML = `<div class="cielo-in" aria-hidden="true">${'<span><img src="img/rondine-up.png" alt=""><img src="img/rondine-mid.png" alt=""><img src="img/rondine-down.png" alt=""></span>'.repeat(3)}${el('mare').innerHTML}</div><div class="carta"><img class="di-giorno" src="img/logo.png" alt="Il Terrazzo delle Rondini" width="150" height="139"><img class="di-notte" src="img/logo-chiaro.png" alt="Il Terrazzo delle Rondini" width="150" height="139"><h2 id="in-titolo">${t}</h2><form id="in-form">${campi}<p id="in-esito" role="alert"></p>${tasto ? `<button class="btn" type="submit">${tasto}</button>` : ''}</form>${sotto}</div><p class="credito">a cura di <a href="https://dpzdigital.com" target="_blank" rel="noopener">dpzdigital</a></p>`;
    el('in-esito').textContent = nota; if (!d.open) d.showModal(); d.querySelector('input')?.focus();
  }
  const spiega = err => err.stato ? err.message : 'Non riesco a collegarmi. Controlla la connessione e riprova.';
  function entra(d) {
    const chi = utente?.email, mie = pendenti();
    // Le modifiche rimaste in sospeso valgono solo se rientra la stessa persona.
    accogli(d, chi === d.utente.email ? mie : {}); if (chi && chi !== d.utente.email) S = structuredClone(base);
    document.body.classList.add('dentro'); el('ingresso').innerHTML = ''; el('ingresso').close(); ridisegna(true); if (Object.keys(pendenti()).length) salva();
  }
  async function invia(ev) {
    ev.preventDefault(); const tasto = ev.target.querySelector('[type=submit]'), esito = el('in-esito'), pw = el('in-pw')?.value, email = el('in-email')?.value.trim(); esito.textContent = '';
    if (el('in-pw2') && el('in-pw2').value !== pw) return esito.textContent = 'Le due password sono diverse.';
    tasto.disabled = true;
    try {
      const d = await chiama(passo === 'invito' ? { azione: 'scegli', gettone, password: pw } : passo === 'codice' ? { azione: 'entra', ...prima, codice: el('in-codice').value.trim() } : { azione: 'entra', email, password: pw });
      if (d.codice) { prima = { email, password: pw }; return mostraIngresso('codice'); }
      prima = null; entra(d); gettone = null;
    } catch (err) {
      if (el('in-esito')) el('in-esito').textContent = spiega(err);
    } finally { tasto.disabled = false; }
  }
  async function altroCodice(tasto) {
    const esito = el('in-esito'); esito.textContent = ''; tasto.disabled = true;
    try { await chiama({ azione: 'entra', ...prima }); esito.textContent = 'Controlla la posta, anche lo spam. Se ne hai appena chiesto uno, vale ancora quello.'; } catch (err) { esito.textContent = spiega(err); } finally { tasto.disabled = false; }
  }
  async function esci() {
    if (sospeso() && !await spedisci()) return dillo('Ci sono modifiche non salvate: aspetta la connessione prima di uscire.');
    await chiama({ azione: 'esci' }).catch(() => {}); base = null; location.replace(location.pathname);
  }

  async function avvia(o) {
    ridisegna = o.ridisegna; dillo = o.dillo; S = vuoto();
    el('ingresso').addEventListener('submit', invia); // Il browser chiude comunque la finestra al secondo Esc: finché serve la password si riapre
    el('ingresso').addEventListener('cancel', ev => ev.preventDefault()); el('ingresso').addEventListener('close', () => { if (el('ingresso').innerHTML) el('ingresso').showModal(); });
    el('ingresso').addEventListener('click', ev => { const p = ev.target.dataset.passo; if (p) mostraIngresso(p); else if ('altro' in ev.target.dataset) altroCodice(ev.target); });
    addEventListener('hashchange', () => { if (location.hash.startsWith('#invito=')) location.reload(); }); addEventListener('beforeunload', ev => { if (base && sospeso()) ev.preventDefault(); });
    document.addEventListener('visibilitychange', () => document.hidden ? base && spedisci() : aggiorna()); addEventListener('online', () => base && spedisci()); setInterval(aggiorna, 60000);
    try {
      const g = location.hash.match(/^#invito=([\w-]+)$/)?.[1];
      if (g) {
        // Il gettone sparisce subito dall'indirizzo e dalla cronologia
        history.replaceState(null, '', location.pathname); const i = await chiama({ azione: 'invito', gettone: g }); gettone = g; mostraIngresso('invito'); el('in-nome').textContent = i.nome; el('in-chi').textContent = i.email; return;
      }
      entra(await chiama());
    } catch (err) { mostraIngresso('entra', err?.stato === 401 ? '' : spiega(err || {})); }
  }
  // Azioni sugli utenti e sulla password; se la sessione è scaduta si ripassa dall'entrata
  const chiedi = async c => { try { return await chiama(c); } catch (err) { if (err.stato === 401) await guasto(err, {}); throw Object.assign(err, { message: spiega(err) }); } };
  // Email: il server scrive i dati della prenotazione presi dall'archivio, quindi prima si salva
  async function posta(c) { if (!await spedisci() || Object.keys(pendenti()).length) throw new Error('Le ultime modifiche non sono ancora salvate: riprova tra poco.'); try { return await chiama(c, '/api/email'); } catch (err) { if (err.stato === 401) await guasto(err, {}); throw Object.assign(err, { message: spiega(err) }); } finally { aggiorna(); } }
  // Prima si salva la bozza, poi il server la copia sul sito
  async function pubblica() { if (!await spedisci() || Object.keys(pendenti()).length) throw new Error('Le ultime modifiche non sono ancora salvate: riprova tra poco.'); accogli(await chiedi({ azione: 'pubblica' }), pendenti()); }
  return { avvia, salva, pubblica, posta, auto: () => auto, rileggi: aggiorna, esci, chiedi, pendenti, utente: () => utente, gente: () => gente, muse: () => muse };
})();
