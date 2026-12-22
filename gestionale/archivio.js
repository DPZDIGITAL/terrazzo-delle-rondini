// Entrata con password e archivio condiviso, solo per la versione vera (vedi PROVA in dati.js).
// S è quello che si vede; "base" è l'ultimo stato confermato dal server. Si inviano solo le differenze tra i due.
const Archivio = (() => {
  const API = '/api/gestionale', el = id => document.getElementById(id);
  let base = null, versione = null, utente = null, timer = null, invio = null, attesa = 0, ridisegna = () => {}, dillo = () => {}, daDisegnare = false;

  const prepara = d => {
    const s = vuoto(); for (const k of ['pren', 'fare', 'spese']) s[k] = d[k];
    for (const k of ['sito', 'imp', 'stato']) Object.assign(s[k], d[k]);
    s.widget = d.widget ?? structuredClone(PRIMI); s.grafica = 2; return s;
  };
  const pendenti = () => { if (!base) return {}; const { posta, online, ...m } = differenze(base, S); return m; };
  const sospeso = () => !!invio || Object.keys(pendenti()).length > 0;
  const rete = t => { el('rete').textContent = t; el('rete').hidden = !t; };

  async function chiama(corpo) {
    const vai = () => fetch(API + (corpo || !versione ? '' : `?versione=${encodeURIComponent(versione)}`), { method: corpo ? 'POST' : 'GET', body: corpo && JSON.stringify(corpo), headers: corpo ? { 'content-type': 'application/json' } : {}, credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(20000) });
    let r = await vai(); if (r.status === 401 && await Accesso.refreshSession().catch(() => null)) r = await vai();
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.errore || 'Il server non risponde.'), { stato: r.status }); return d;
  }
  // Riparte dai dati del server e ci rimette sopra le modifiche fatte qui e non ancora salvate.
  function accogli(d, mie) {
    if (d.uguale) return; const prima = S && canone(S); base = prepara(d.stato); versione = d.versione; utente = d.utente; S = unisci(base, mie); presenze();
    if (prima !== canone(S)) daDisegnare = true; mostra();
  }
  // Mentre qualcuno sta scrivendo in una pagina il ridisegno aspetta, altrimenti perderebbe il testo.
  function mostra() { if (daDisegnare && !document.activeElement?.matches('#vista :is(input,textarea,select)')) { daDisegnare = false; ridisegna(); } }

  function salva() { clearTimeout(timer); timer = setTimeout(spedisci, 500); }
  async function spedisci() {
    clearTimeout(timer); if (invio) return invio; const m = pendenti(); if (!Object.keys(m).length) return true;
    const inviato = structuredClone(S);
    invio = (async () => {
      try { const d = await chiama(m), { posta, online, ...nuove } = differenze(inviato, S); accogli(d, nuove); attesa = 0; rete(''); return true; }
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
    if (err.stato === 403) { rete(err.message); return false; }
    attesa = Math.min(60, attesa * 2 || 3); rete('Modifiche non ancora salvate: riprovo appena torna la connessione.'); clearTimeout(timer); timer = setTimeout(spedisci, attesa * 1000); return false;
  }
  async function aggiorna() {
    if (!base || invio || el('ingresso').open || document.hidden) return; if (Object.keys(pendenti()).length) return spedisci();
    const quando = versione; try { const d = await chiama(); if (!invio && versione === quando) accogli(d, pendenti()); else mostra(); mostra(); } catch (err) { if (err.stato === 401) await guasto(err, {}); }
  }

  /* ---------- Entrata ---------- */
  const campo = (id, nome, tipo, auto, extra = '') => `<label class="c" for="${id}"><span>${nome}</span><input id="${id}" type="${tipo}" autocomplete="${auto}" required ${extra}></label>`;
  const nuovaPw = campo('in-pw', 'Nuova password, almeno 12 caratteri', 'password', 'new-password', 'minlength="12"') + campo('in-pw2', 'Ripeti la password', 'password', 'new-password', 'minlength="12"');
  const PASSI = {
    entra: ['Entra nel gestionale', campo('in-email', 'Email', 'email', 'username') + campo('in-pw', 'Password', 'password', 'current-password'), 'Entra', '<button type="button" class="link" data-passo="dimenticata">Password dimenticata?</button>'],
    dimenticata: ['Password dimenticata', '<p>Ti mandiamo un\'email con il link per sceglierne una nuova.</p>' + campo('in-email', 'Email', 'email', 'username'), 'Manda il link', '<button type="button" class="link" data-passo="entra">Torna indietro</button>'],
    invito: ['Il tuo accesso al gestionale', '<p>Scegli la tua password. La usi solo tu, qui.</p>' + nuovaPw, 'Salva ed entra', ''],
    nuova: ['Scegli una nuova password', nuovaPw, 'Salva ed entra', '']
  };
  let passo = 'entra', gettone = null;
  function mostraIngresso(p, nota = '') {
    passo = p; const [t, campi, tasto, sotto] = PASSI[p], d = el('ingresso');
    d.innerHTML = `<img src="img/logo.png" alt="Il Terrazzo delle Rondini" width="150" height="139"><h2 id="in-titolo">${t}</h2><form id="in-form">${campi}<p id="in-esito" role="alert"></p><button class="btn" type="submit">${tasto}</button></form>${sotto}`;
    el('in-esito').textContent = nota; if (!d.open) d.showModal(); d.querySelector('input').focus();
  }
  const codice = err => err.status ?? err.cause?.status ?? err.stato;
  const spiega = err => ({ 400: 'Email o password non corrette.', 401: 'Email o password non corrette.', 404: 'Il link non è più valido: chiedine uno nuovo.', 422: 'Il link non è più valido o la password non va bene.', 429: 'Troppi tentativi: riprova tra qualche minuto.' })[codice(err)] || (err.stato ? err.message : 'Non riesco a collegarmi. Controlla la connessione e riprova.');
  async function entra() {
    const chi = utente?.email, mie = pendenti(); versione = null; const d = await chiama();
    // Le modifiche rimaste in sospeso valgono solo se rientra la stessa persona.
    accogli(d, chi === d.utente.email ? mie : {}); if (chi && chi !== d.utente.email) S = structuredClone(base);
    document.body.classList.add('dentro'); el('ingresso').innerHTML = ''; el('ingresso').close(); ridisegna(); if (Object.keys(pendenti()).length) salva();
  }
  async function invia(ev) {
    ev.preventDefault(); const tasto = ev.target.querySelector('[type=submit]'), esito = el('in-esito'), pw = el('in-pw')?.value, email = el('in-email')?.value.trim(); esito.textContent = '';
    if (el('in-pw2') && el('in-pw2').value !== pw) return esito.textContent = 'Le due password sono diverse.';
    tasto.disabled = true;
    try {
      if (passo === 'dimenticata') {
        // Stessa risposta che l'email esista o no, per non rivelare chi ha un accesso.
        await Accesso.requestPasswordRecovery(email).catch(err => { if (!(codice(err) < 500) || codice(err) === 429) throw err; });
        return mostraIngresso('entra', 'Se l\'email è giusta, tra poco arriva il link. Guarda anche nello spam.');
      }
      if (passo === 'entra') await Accesso.login(email, pw);
      // L'invito da solo non apre la sessione per il server: serve anche l'accesso normale
      if (passo === 'invito') { const u = await Accesso.acceptInvite(gettone, pw); gettone = null; await Accesso.login(u.email, pw); }
      if (passo === 'nuova') await Accesso.updateUser({ password: pw });
      gettone = null; await entra();
    } catch (err) {
      if (err.stato === 403) await Accesso.logout().catch(() => {});
      if (el('in-esito')) el('in-esito').textContent = spiega(err);
    } finally { tasto.disabled = false; }
  }
  async function esci() {
    if (sospeso() && !await spedisci()) return dillo('Ci sono modifiche non salvate: aspetta la connessione prima di uscire.');
    await Accesso.logout().catch(() => {}); base = null; location.replace(location.pathname);
  }
  const cambiaPassword = pw => Accesso.updateUser({ password: pw });

  async function avvia(o) {
    ridisegna = o.ridisegna; dillo = o.dillo; S = vuoto();
    el('ingresso').addEventListener('submit', invia); // Il browser chiude comunque la finestra al secondo Esc: finché serve la password si riapre
    el('ingresso').addEventListener('cancel', ev => ev.preventDefault()); el('ingresso').addEventListener('close', () => { if (el('ingresso').innerHTML) el('ingresso').showModal(); });
    el('ingresso').addEventListener('click', ev => { const p = ev.target.dataset.passo; if (p) mostraIngresso(p); });
    addEventListener('beforeunload', ev => { if (base && sospeso()) ev.preventDefault(); });
    document.addEventListener('visibilitychange', () => document.hidden ? base && spedisci() : aggiorna()); addEventListener('online', () => base && spedisci()); setInterval(aggiorna, 60000);
    try {
      await new Promise((bene, male) => { const s = document.createElement('script'); s.src = 'accesso.js'; s.onload = bene; s.onerror = male; document.head.append(s); });
      if (/^#(invite|recovery|confirmation)_token=/.test(location.hash)) {
        let c = null; try { c = await Accesso.handleAuthCallback(); } catch { history.replaceState(null, '', location.pathname); return mostraIngresso('dimenticata', 'Il link è scaduto o già usato: scrivi la tua email per averne uno nuovo.'); }
        if (c?.type === 'invite') { gettone = c.token; return mostraIngresso('invito'); } if (c?.type === 'recovery') return mostraIngresso('nuova');
      }
      if (!await Accesso.getUser()) return mostraIngresso('entra'); await entra();
    } catch (err) { if (err?.stato === 403) await Accesso.logout().catch(() => {}); mostraIngresso('entra', err?.stato === 401 ? '' : spiega(err || {})); }
  }
  return { avvia, salva, esci, cambiaPassword, pendenti, utente: () => utente };
})();
