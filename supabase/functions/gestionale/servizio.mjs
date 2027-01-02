// Regole di accesso e azioni del gestionale. "accessi" parla con Supabase Auth, "db" chiama le funzioni SQL g_*.
import { MASSIMO, RUOLI, Rifiuto, canale, convalida, documento, idValido, lettera, password, persona, richiesta, scrivibile, segno, soluzione, uuid } from './regole.mjs';
import { muse } from './muse.mjs';
import { indirizzo, leggi, scarica, scrivi } from './calendari.mjs';
import { DOCUMENTI, MEZZI, MOTIVI, ora, ospiti, questura, regione, scelta } from './schedine.mjs';

const MAX_CORPO = 6_000_000, ORE_INVITO = 24 * 7, ORE_PASSWORD = 24, ACCESSO = 'rondini_accesso', RINNOVO = 'rondini_rinnovo', NOTO = 'rondini_noto';
const impronta = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const segreto = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' })[c]);
const biscotto = (n, v, durata) => `${n}=${v}; Path=/api/; HttpOnly; Secure; SameSite=Strict; Max-Age=${durata}`;

// "Chrome su Windows": basta per riconoscere i propri dispositivi nel registro
export function apparecchio(ua = '') {
  const b = /Edg/.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Programma sconosciuto';
  const s = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : ''; return s ? `${b} su ${s}` : b;
}

export function crea({ accessi, db, origini, cassetto, prendi, avvisa = async () => false, attesa = 3000 }) {
  // Gli avvisi partono dopo la risposta: se la posta è ferma, chi entra non aspetta e "battito" riprova
  const spedisci = codici => { for (const c of codici ?? []) { const x = Promise.resolve(avvisa(c)).catch(e => console.error('Avviso', e?.name)); globalThis.EdgeRuntime?.waitUntil?.(x); } };
  // Legge i calendari dei portali. Se uno non risponde, gli altri vanno avanti e l'errore si vede nelle impostazioni.
  async function aggiorna(id = null) {
    return Promise.all((await db('g_calendari_turno', { p_id: id })).map(async c => {
      try { return await db('g_calendario_importa', { p_id: c.id, p_eventi: leggi(await scarica(c.url, prendi), c.canale) }); }
      catch (e) { const nota = e instanceof Rifiuto || e?.code === 'P0001' ? e.message : 'Lettura non riuscita: riprovo più tardi.'; if (!(e instanceof Rifiuto)) console.error('Calendario', e?.name, e?.code); await db('g_calendario_errore', { p_id: c.id, p_errore: nota }); return { errore: nota }; }
    }));
  }
  const assistente = muse({ db, impronta, segreto });
  return async req => {
    const uscita = [], risposta = (stato, corpo) => { const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' }); for (const c of uscita) h.append('set-cookie', c); return new Response(JSON.stringify(corpo), { status: stato, headers: h }); };
    const apri = s => uscita.push(biscotto(ACCESSO, s.accesso, 3600), biscotto(RINNOVO, s.rinnovo, 60 * 86400)), chiudi = () => uscita.push(biscotto(ACCESSO, '', 0), biscotto(RINNOVO, '', 0));
    const letto = n => req.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${n}=([A-Za-z0-9._-]+)`))?.[1];
    const disp = apparecchio(req.headers.get('user-agent') ?? ''), ip = (req.headers.get('x-nf-client-connection-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? '').trim().match(/^[\da-fA-F.:]{3,45}$/)?.[0] ?? ''; // solo per il registro: si può falsificare
    // Il codice di questo dispositivo: resta un anno e serve solo a riconoscerlo, non fa entrare
    const noto = () => { const t = letto(NOTO); return t && /^[\w-]{43}$/.test(t) ? t : null; };
    const ricorda = async () => { const t = noto() ?? segreto(); uscita.push(biscotto(NOTO, t, 400 * 86400)); return impronta(t); };
    const evento = async (p, tipo, { a = null, capi = false } = {}) => spedisci(await db('g_evento', { p_persona: p.id, p_tipo: tipo, p_dispositivo: disp, p_ip: ip, p_a: a, p_capi: capi }));
    const ingresso = async (p, tipo) => db('g_ingresso', { p_persona: p.id, p_impronta: await ricorda(), p_tipo: tipo, p_dispositivo: disp, p_ip: ip });
    // Da un dispositivo mai usato la password non basta: serve il codice mandato alla sua email. Vero se può passare.
    async function codice(p, scritto) {
      if (noto() && await db('g_conosciuto', { p_persona: p.id, p_impronta: await impronta(noto()) })) return true;
      const io = await ricorda(), firma = c => impronta(`${p.id}:${c}`);
      if (typeof scritto === 'string' && scritto) {
        const r = await db('g_codice_prova', { p_persona: p.id, p_impronta: io, p_codice: await firma(scritto.replace(/\D/g, '')) });
        if (r !== 'ok') throw new Rifiuto(400, r === 'no' ? 'Il codice non è giusto: ricontrollalo nell\'email.' : 'Il codice non vale più: fattene mandare un altro.'); return true;
      }
      const n = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0'), r = await db('g_codice', { p_persona: p.id, p_impronta: io, p_codice: await firma(n), p_dispositivo: disp, p_ip: ip });
      if (r.fermo) throw new Rifiuto(429, 'Hai chiesto troppi codici: riprova tra un\'ora, oppure usa un dispositivo da cui sei già entrato.');
      if (r.avviso && !await avvisa(r.avviso, n).catch(() => false)) { await db('g_codice_togli', { p_persona: p.id, p_impronta: io }); throw new Rifiuto(503, 'Non riesco a mandarti il codice per email: riprova tra poco, oppure usa un dispositivo da cui sei già entrato.'); }
      return false;
    }
    // Controlla la password contando i tentativi
    async function prova(email, password) {
      const t = await db('g_tentativo', { p_email: email, p_chiave: await impronta(email), p_noto: noto() ? await impronta(noto()) : '', p_dispositivo: disp, p_ip: ip });
      if (t.fermo) { spedisci(t.avvisi); throw new Rifiuto(429, 'Troppi tentativi: riprova tra un quarto d\'ora, oppure usa un dispositivo da cui sei già entrato.'); }
      let s; try { s = await accessi.entra(email, password); } catch (e) { await db('g_tentativo_togli', { p_id: t.id }); throw e; }
      if (s) await db('g_tentativo_togli', { p_id: t.id }); return s;
    }
    // Chi sta chiedendo: la sessione la conferma Supabase, il permesso l'elenco delle persone.
    async function chi() {
      let accesso = letto(ACCESSO), utente = accesso && await accessi.chi(accesso);
      if (!utente && letto(RINNOVO)) { const s = await accessi.rinnova(letto(RINNOVO)); if (s) { apri(s); ({ accesso, utente } = s); } }
      if (!utente) throw new Rifiuto(401, 'Devi entrare con email e password.');
      const p = await db('g_persona', { p_utente: utente }); if (!p) { chiudi(); throw new Rifiuto(403, 'Il tuo accesso non è attivo. Chiedi a chi amministra il gestionale.'); }
      // Una sessione vale solo dal dispositivo che è entrato di qui: presa direttamente da Supabase salterebbe codice e limiti.
      if (!(noto() && await db('g_conosciuto', { p_persona: p.id, p_impronta: await impronta(noto()) }))) {
        const s = accessi.sessione(accesso); if (!s || !await db('g_sessione_prima', { p_sessione: s })) { chiudi(); throw new Rifiuto(401, 'Devi entrare con email e password.'); }
        await ingresso(p, 'gia'); // era già dentro quando è nato questo controllo
      }
      return { ...p, utente, accesso };
    }
    const amministra = async () => { const p = await chi(); if (p.ruolo !== 'amministratore') throw new Rifiuto(403, 'Questa parte è riservata a chi amministra.'); return p; };
    const dati = async (p, versione = null) => { const r = await db('g_leggi', { p_persona: p.id, p_versione: versione }); return { ...r, utente: { nome: p.nome, email: p.email, ruolo: p.ruolo } }; };
    const elenco = async p => ({ persone: (await db('g_persone', {})).map(x => ({ ...x, io: x.id === p.id })) });
    async function link(id, ore) { const t = segreto(), scade = await db('g_link', { p_id: id, p_impronta: await impronta(t), p_ore: ore }); if (!scade) throw new Rifiuto(400, 'Questo accesso è sospeso.'); return { link: `/gestionale/#invito=${t}`, scade }; }
    const invito = async t => { const i = typeof t === 'string' && /^[\w-]{40,60}$/.test(t) && await db('g_invito', { p_impronta: await impronta(t) }); if (!i) throw new Rifiuto(404, 'Il link non è più valido: fattene mandare uno nuovo.'); return i; };

    // Check-in online: il link è la chiave, e fa vedere solo nome, date e soluzione
    const arrivo = async t => { const a = typeof t === 'string' && /^[\w-]{40,60}$/.test(t) && await db('g_arrivo', { p_gettone: t }); if (!a) throw new Rifiuto(404, 'Questo link non è più valido: chiedetene uno nuovo ad Alex e Graziella.'); return a; };
    const prenotazione = x => { if (!idValido(x)) throw new Rifiuto(400, 'Prenotazione non valida'); return x; };
    const arrivoDi = async id => { const a = await db('g_arrivo_apri', { p_pren: prenotazione(id), p_gettone: segreto() }); if (!a) throw new Rifiuto(400, 'Il check-in online si usa con le prenotazioni confermate.'); return a; };
    const calendari = async () => ({ calendari: await db('g_calendari', {}) }), carte = async () => ({ documenti: await db('g_documenti', {}) });
    const AZIONI = {
      battito: async () => { await db('g_battito', {}); await db('g_arrivi_pulizia', {}); spedisci(await db('g_avvisi_fermi', {})); await aggiorna(); return { ok: true }; },
      richiesta: async c => { const { id, ...b } = richiesta(c, await db('g_prezzi', {})); await db('g_richiesta', { p_id: 'x' + crypto.randomUUID().replaceAll('-', ''), p: b }); return { ok: true }; },
      async arrivo(c) { const a = await arrivo(c.gettone); return { ...a, max: MASSIMO[a.sol], stati: await db('g_stati', {}), documenti: DOCUMENTI, motivi: MOTIVI, mezzi: MEZZI }; },
      async luoghi(c) { await arrivo(c.gettone); return { luoghi: typeof c.cerca === 'string' && c.cerca.length <= 60 ? await db('g_luoghi', { p_cerca: c.cerca }) : [] }; },
      async 'arrivo-invia'(c) {
        const a = await arrivo(c.gettone); if (a.chiuso) throw new Rifiuto(400, 'La registrazione è già stata fatta. Per correggere qualcosa scriveteci.'); if (c.consenso !== true) throw new Rifiuto(400, 'Manca la conferma di aver letto l\'informativa.');
        const l = await ospiti(c, MASSIMO[a.sol], a.dal, x => db('g_luoghi_codici', { p_codici: x }));
        if (!await db('g_arrivo_invia', { p_gettone: c.gettone, p_ospiti: l, p_ora: ora(c.ora), p_motivo: scelta(c.motivo, MOTIVI), p_mezzo: scelta(c.mezzo, MEZZI) })) throw new Rifiuto(404, 'Questo link non è più valido.'); return { ok: true, ospiti: l.length };
      },
      async 'arrivo-apri'(c) { await chi(); return arrivoDi(c.id); },
      async 'arrivo-questura'(c) { await chi(); const a = await arrivoDi(c.id); if (!a.ospiti.length) throw new Rifiuto(400, 'Gli ospiti non hanno ancora compilato il check-in.'); return { nome: `questura-${a.dal}-${a.pren.slice(1, 6)}.txt`, testo: questura(a) }; },
      async 'arrivi-regione'(c) {
        const p = await chi(); if (typeof c.mese !== 'string' || !/^20\d\d-(0[1-9]|1[0-2])$/.test(c.mese)) throw new Rifiuto(400, 'Mese non valido');
        const i = (await dati(p)).stato.imp.attivita ?? {}, n = k => /^[1-9]\d{0,2}$/.test(i[k] ?? '') ? +i[k] : 0; if (!/^[\w-]{2,30}$/.test(i.ross ?? '') || !n('camere') || !n('letti')) throw new Rifiuto(400, 'Prima scrivi in Attività il codice della struttura su Ross1000, le camere e i letti: li trovi nel portale della Regione.');
        const l = await db('g_arrivi_mese', { p_da: c.mese + '-01' }), pronti = l.filter(a => a.ospiti.length);
        return { nome: `${i.ross}_${c.mese}.txt`, testo: regione(l, { camere: n('camere'), letti: n('letti') }), ospiti: pronti.reduce((t, a) => t + a.ospiti.length, 0), mancano: l.filter(a => !a.ospiti.length).map(a => a.nome) };
      },
      // Muse: la chiave la crea e la toglie chi amministra, le proposte le approva chiunque lavori nel gestionale
      muse: async () => { const p = await chi(); return { muse: { ...await db('g_muse', {}), capo: p.ruolo === 'amministratore' } }; },
      async 'muse-salva'(c) {
        const p = await amministra(); if (!['guarda', 'chiede', 'fa'].includes(c.modo) || typeof c.documenti !== 'boolean') throw new Rifiuto(400, 'Permessi non validi');
        // Testi, canali e commissioni mai cambiati vivono solo nella pagina: si scrivono in archivio, così Muse vede le stesse cose
        if (c.base) { const b = convalida({ sito: c.base.sito, imp: c.base.imp }), { sito, imp } = (await dati(p)).stato; for (const [k, v] of [['sito', sito], ['imp', imp]]) for (const x in b[k]) if (v[x]) delete b[k][x]; await db('g_salva', { p_persona: p.id, p_mod: b }); }
        const chiave = c.nuova === true ? 'rondini_' + segreto() : null; await db('g_muse_salva', { p_persona: p.id, p_impronta: chiave && await impronta(chiave), p_modo: c.modo, p_documenti: c.documenti }); if (chiave) await evento(p, 'muse', { capi: true }); return { chiave, ...await AZIONI.muse() };
      },
      async 'muse-togli'() { await amministra(); await db('g_muse_togli', {}); return AZIONI.muse(); },
      async 'muse-decidi'(c) { const p = await chi(); if (typeof c.si !== 'boolean') throw new Rifiuto(400, 'Dati non validi'); await assistente.decidi(p, uuid(c.id), c.si); return AZIONI.muse(); },
      async 'muse-torna'(c) { const p = await chi(); await assistente.torna(p, uuid(c.id)); return AZIONI.muse(); },
      // Email agli ospiti: qui si controlla chi chiede e si scrive lo storico, a spedire è la funzione di Netlify (lib/posta.mjs)
      async 'email-prepara'(c) {
        const p = await chi(), x = lettera(c), id = prenotazione(c.id), soldi = ['bonifico', 'pagamento', 'rimborso', 'rimborsato'].includes(x.tipo); if (soldi && !x.importo) throw new Rifiuto(400, 'Manca l\'importo.');
        if (x.tipo === 'bonifico' && !(await db('g_email_imp', {})).attivita?.iban) throw new Rifiuto(400, 'Manca l\'IBAN: scrivilo in Attività, Banca e assicurazione.');
        const gettone = x.tipo === 'arrivo' ? (await arrivoDi(id)).gettone : null;
        return { ...await db('g_email_prepara', { p_da: p.nome, p_pren: id, p_tipo: x.tipo, p_oggetto: x.oggetto, p_testo: x.testo, p_importo: soldi ? x.importo : null, p_lingua: x.lingua }), gettone };
      },
      // Chi ha preparato l'email conosce il suo codice: vale una volta sola e per pochi minuti
      async 'email-esito'(c) { const t = (x, n) => typeof x === 'string' ? x.slice(0, n) : null; return { ok: await db('g_email_esito', { p_id: uuid(c.id), p_ok: c.ok === true, p_errore: t(c.errore, 200), p_oggetto: t(c.oggetto, 200), p_testo: t(c.testo, 5000) }) }; },
      async 'messaggio-segna'(c) { const p = await chi(), x = segno(c); await db('g_messaggio_segna', { p_da: p.nome, p_pren: prenotazione(c.id), p_canale: x.canale, p_tipo: x.tipo, p_oggetto: x.oggetto, p_testo: x.testo }); return { ok: true }; },
      async messaggio(c) { await chi(); return { messaggio: await db('g_messaggio', { p_id: uuid(c.id) }) }; },
      async 'messaggio-togli'(c) { await chi(); await db('g_messaggio_togli', { p_id: uuid(c.id) }); return { ok: true }; },
      async 'saluti-auto'(c) { await amministra(); if (c.impronta !== null && !(typeof c.impronta === 'string' && /^[0-9a-f]{64}$/.test(c.impronta))) throw new Rifiuto(400, 'Dati non validi'); await db('g_auto_metti', { p_impronta: c.impronta }); return { ok: true }; },
      'posta-coda': async c => ({ coda: typeof c.chiave === 'string' && c.chiave.length === 64 ? await db('g_posta_coda', { p_impronta: await impronta(c.chiave) }) : [] }),
      // Avvisi di sicurezza: chi conosce il codice, casuale e valido una volta, li prende per spedirli
      'avviso-prendi': async c => ({ avviso: await db('g_avviso_prendi', { p_id: uuid(c.id) }) }),
      async 'avviso-inviato'(c) { await db('g_avviso_inviato', { p_id: uuid(c.id) }); return { ok: true }; },
      risposta: async c => ({ si: typeof c.email === 'string' && c.email.length <= 200 && await db('g_risposta', { p_chiave: await impronta(c.email.trim().toLowerCase()) }) }),
      accessi: async () => { const p = await chi(); return { accessi: await db('g_accessi', { p_persona: p.id, p_tutti: p.ruolo === 'amministratore' }) }; },
      async 'esci-altri'() { const p = await chi(); await accessi.esci(p.accesso, 'others'); await db('g_dispositivi_solo', { p_persona: p.id, p_impronta: await ricorda(), p_nome: disp }); await evento(p, 'uscite'); return AZIONI.accessi(); },
      async pubblica() { const p = await chi(); await db('g_pubblica', { p_persona: p.id }); return dati(p); },
      calendari: async () => { await chi(); return calendari(); },
      async 'calendario-salva'(c) {
        await chi(); const agenda = c.canale === 'agenda', url = agenda || !c.url ? '' : indirizzo(c.url), id = c.id ? uuid(c.id) : null;
        const x = await db('g_calendario_salva', { p_id: id, p_canale: canale(c.canale), p_sol: agenda ? 'app' : soluzione(c.sol), p_url: url, p_gettone: id ? null : segreto() }); if (!x) throw new Rifiuto(404, 'Calendario non trovato.');
        return { id: x, esito: url ? (await aggiorna(x))[0] : null, ...await calendari() };
      },
      async 'calendario-aggiorna'(c) { await chi(); return { esito: (await aggiorna(uuid(c.id)))[0] ?? null, ...await calendari() }; },
      async 'calendario-elimina'(c) { await chi(); await db('g_calendario_elimina', { p_id: uuid(c.id) }); return calendari(); },
      documenti: async () => { await amministra(); return carte(); },
      async 'documento-nuovo'(c) {
        await amministra(); const d = documento(c), file = crypto.randomUUID(); await cassetto.metti(file, d.byte, d.mime);
        try { await db('g_documento_nuovo', { p_nome: d.nome, p_tipo: d.tipo, p_scade: d.scade, p_file: file, p_mime: d.mime, p_misura: d.byte.length }); } catch (e) { await cassetto.togli(file).catch(() => {}); throw e; }
        return carte();
      },
      async 'documento-apri'(c) { await amministra(); const f = await db('g_documento_file', { p_id: uuid(c.id) }); if (!f) throw new Rifiuto(404, 'Documento non trovato.'); return { link: await cassetto.link(f) }; },
      async 'documento-elimina'(c) { await amministra(); const id = uuid(c.id), f = await db('g_documento_file', { p_id: id }); if (f) { await cassetto.togli(f); await db('g_documento_elimina', { p_id: id }); } return carte(); },
      async entra(c) {
        const s = scrivibile(c.email) && scrivibile(c.password) && c.email.length <= 200 && await prova(c.email.trim().toLowerCase(), c.password); if (!s) throw new Rifiuto(400, 'Email o password non corrette.');
        const p = await db('g_persona', { p_utente: s.utente }); if (!p) { await accessi.esci(s.accesso); throw new Rifiuto(403, 'Il tuo accesso non è attivo. Chiedi a chi amministra il gestionale.'); }
        let passa; try { passa = await codice(p, c.codice); } finally { if (!passa) await accessi.esci(s.accesso).catch(() => {}); }
        if (!passa) return { codice: true }; apri(s); await ingresso(p, 'entrata'); return dati(p);
      },
      invito: async c => { const { nome, email } = await invito(c.gettone); return { nome, email }; },
      async scegli(c) {
        const i = await invito(c.gettone), pw = password(c.password), utente = i.utente ?? await accessi.crea(i.email, pw); // prima si consuma il link, poi si cambia la password: di due richieste insieme ne vale una sola
        if (!await db('g_invito_usa', { p_impronta: await impronta(c.gettone), p_utente: utente })) throw new Rifiuto(404, 'Il link non è più valido: fattene mandare uno nuovo.');
        if (i.utente) await accessi.cambia(utente, pw); const s = await accessi.entra(i.email, pw); await accessi.esci(s.accesso, 'others'); apri(s); const p = await db('g_persona', { p_utente: utente });
        await db('g_dispositivi_solo', { p_persona: p.id, p_impronta: await ricorda(), p_nome: disp }); await evento(p, 'password', { a: i.utente ? p.id : null }); return dati(p);
      },
      async esci() { const a = letto(ACCESSO); if (a) await accessi.esci(a).catch(() => {}); chiudi(); return { ok: true }; },
      salva: async c => { const p = await chi(), r = await db('g_salva', { p_persona: p.id, p_mod: convalida(c.modifiche) }); return { ...r, utente: { nome: p.nome, email: p.email, ruolo: p.ruolo } }; },
      async password(c) {
        const p = await chi(), pw = password(c.nuova); if (typeof c.attuale !== 'string' || !await prova(p.email, c.attuale)) throw new Rifiuto(400, 'La password attuale non è corretta.');
        await accessi.cambia(p.utente, pw); const s = await accessi.entra(p.email, pw); await accessi.esci(s.accesso, 'others'); apri(s);
        await db('g_dispositivi_solo', { p_persona: p.id, p_impronta: await ricorda(), p_nome: disp }); await evento(p, 'password', { a: p.id }); return { ok: true };
      },
      persone: async () => elenco(await amministra()),
      async 'persona-nuova'(c) { const p = await amministra(), x = persona(c), id = await db('g_persona_nuova', { p_nome: x.nome, p_email: x.email, p_ruolo: x.ruolo }); await evento(p, 'persona', { capi: true }); return { ...await link(id, ORE_INVITO), ...await elenco(p) }; },
      async 'persona-link'(c) { const p = await amministra(), id = uuid(c.id), x = (await db('g_persone', {})).find(y => y.id === id); if (!x) throw new Rifiuto(404, 'Persona non trovata.'); const l = await link(id, x.entrata ? ORE_PASSWORD : ORE_INVITO); await evento(p, 'link', { a: id }); return { ...l, ...await elenco(p) }; },
      async 'persona-cambia'(c) {
        const p = await amministra(), nome = persona({ ...c, email: 'x@x.it' }).nome; if (!RUOLI.includes(c.ruolo) || typeof c.attiva !== 'boolean') throw new Rifiuto(400, 'Dati non validi');
        if (c.id === p.id && (!c.attiva || c.ruolo !== p.ruolo)) throw new Rifiuto(400, 'Non puoi togliere i permessi a te stesso: deve farlo un altro amministratore.');
        await db('g_persona_cambia', { p_id: uuid(c.id), p_nome: nome, p_ruolo: c.ruolo, p_attiva: c.attiva }); return elenco(p);
      },
      async 'persona-elimina'(c) {
        const p = await amministra(); if (c.id === p.id) throw new Rifiuto(400, 'Non puoi eliminare il tuo accesso: deve farlo un altro amministratore.');
        const utente = await db('g_persona_elimina', { p_id: uuid(c.id) }); if (utente) await accessi.elimina(utente); return elenco(p);
      }
    };

    try {
      if (new URL(req.url).searchParams.has('muse')) return await assistente.servi(req);
      const ics = req.method === 'GET' && new URL(req.url).searchParams.get('ics');
      if (ics) { const u = /^[\w-]{40,60}(\.ics)?$/.test(ics) && await db('g_uscita', { p_gettone: ics.replace(/\.ics$/, '') }); return u ? new Response(scrivi(u), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'inline; filename="calendario.ics"', 'x-robots-tag': 'noindex' } }) : new Response('Calendario non trovato', { status: 404 }); }
      const q = req.method === 'GET' && new URL(req.url).searchParams;
      // Quello che il sito pubblico mostra: testi, prezzi e foto pubblicati dal gestionale
      if (q && q.has('sito')) return new Response(JSON.stringify(await db('g_sito', {})), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-content-type-options': 'nosniff' } });
      // Date occupate, senza nomi. Prima si rileggono i portali, se l'ultima volta è di oltre 14 minuti fa: uno lento non fa aspettare chi guarda il sito.
      if (q && q.has('occupato')) {
        const giro = aggiorna().catch(e => console.error('Calendari', e?.name, e?.code)); globalThis.EdgeRuntime?.waitUntil?.(giro);
        let t; await Promise.race([giro, new Promise(r => { t = setTimeout(r, attesa); })]); clearTimeout(t);
        return new Response(JSON.stringify(await db('g_occupato', {})), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-content-type-options': 'nosniff' } });
      }
      if (q && q.has('foto')) {
        const f = ['home', 'app', 'nido', 'volo'].includes(q.get('foto')) && await db('g_sito_foto', { p_pagina: q.get('foto') }), m = f && f.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
        return m ? new Response(Uint8Array.from(atob(m[2]), x => x.charCodeAt(0)), { headers: { 'content-type': m[1], 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }) : new Response('Foto non trovata', { status: 404 });
      }
      if (req.method === 'GET') {
        const p = await chi(), v = new URL(req.url).searchParams.get('versione'); return risposta(200, await dati(p, /^\d{1,18}$/.test(v ?? '') ? v : null));
      }
      if (req.method !== 'POST') throw new Rifiuto(405, 'Metodo non previsto');
      const corpo = await req.text(); if (corpo.length > MAX_CORPO) throw new Rifiuto(413, 'Troppi dati: prova con una foto più piccola.');
      let c; try { c = JSON.parse(corpo); } catch { throw new Rifiuto(400, 'Dati non leggibili'); }
      if (!c || !Object.hasOwn(AZIONI, c.azione)) throw new Rifiuto(400, 'Azione non prevista');
      // Un altro sito non può far fare nulla usando la sessione aperta nel browser.
      if (c.azione !== 'battito' && !origini.test(req.headers.get('origin') || '')) throw new Rifiuto(403, 'Richiesta non valida.');
      return risposta(200, await AZIONI[c.azione](c));
    } catch (e) {
      if (e instanceof Rifiuto) return risposta(e.stato, { errore: e.message });
      if (e?.code === '23P01') return risposta(409, { errore: e.message.startsWith('Date') ? e.message : 'Date già occupate' });
      if (e?.code === '23505') return risposta(400, { errore: 'C\'è già una persona con questa email.' });
      if (e?.code === 'P0001') return risposta(400, { errore: e.message });
      if (e?.status === 429) return risposta(429, { errore: 'Troppi tentativi: riprova tra qualche minuto.' });
      // Nei registri solo il tipo di errore, mai i dati degli ospiti
      console.error('Gestionale', e?.name, e?.code, e?.status); return risposta(500, { errore: 'Qualcosa non ha funzionato.' });
    }
  };
}
