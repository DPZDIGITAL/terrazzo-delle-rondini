// Regole di accesso e azioni del gestionale. "accessi" parla con Supabase Auth, "db" chiama le funzioni SQL g_*.
import { RUOLI, Rifiuto, canale, convalida, documento, password, persona, richiesta, soluzione, uuid } from './regole.mjs';
import { indirizzo, leggi, scarica, scrivi } from './calendari.mjs';

const MAX_CORPO = 6_000_000, ORE_INVITO = 24 * 7, ORE_PASSWORD = 24, ACCESSO = 'rondini_accesso', RINNOVO = 'rondini_rinnovo';
const impronta = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const segreto = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' })[c]);
const biscotto = (n, v, durata) => `${n}=${v}; Path=/api/; HttpOnly; Secure; SameSite=Strict; Max-Age=${durata}`;

export function crea({ accessi, db, origini, cassetto, prendi }) {
  // Legge i calendari dei portali. Se uno non risponde, gli altri vanno avanti e l'errore si vede nelle impostazioni.
  async function aggiorna(id = null) {
    return Promise.all((await db('g_calendari_turno', { p_id: id })).map(async c => {
      try { return await db('g_calendario_importa', { p_id: c.id, p_eventi: leggi(await scarica(c.url, prendi), c.canale) }); }
      catch (e) { const nota = e instanceof Rifiuto || e?.code === 'P0001' ? e.message : 'Lettura non riuscita: riprovo più tardi.'; if (!(e instanceof Rifiuto)) console.error('Calendario', e?.name, e?.code); await db('g_calendario_errore', { p_id: c.id, p_errore: nota }); return { errore: nota }; }
    }));
  }
  return async req => {
    const uscita = [], risposta = (stato, corpo) => { const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' }); for (const c of uscita) h.append('set-cookie', c); return new Response(JSON.stringify(corpo), { status: stato, headers: h }); };
    const apri = s => uscita.push(biscotto(ACCESSO, s.accesso, 3600), biscotto(RINNOVO, s.rinnovo, 60 * 86400)), chiudi = () => uscita.push(biscotto(ACCESSO, '', 0), biscotto(RINNOVO, '', 0));
    const letto = n => req.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${n}=([A-Za-z0-9._-]+)`))?.[1];
    // Chi sta chiedendo: la sessione la conferma Supabase, il permesso l'elenco delle persone.
    async function chi() {
      let accesso = letto(ACCESSO), utente = accesso && await accessi.chi(accesso);
      if (!utente && letto(RINNOVO)) { const s = await accessi.rinnova(letto(RINNOVO)); if (s) { apri(s); ({ accesso, utente } = s); } }
      if (!utente) throw new Rifiuto(401, 'Devi entrare con email e password.');
      const p = await db('g_persona', { p_utente: utente }); if (!p) { chiudi(); throw new Rifiuto(403, 'Il tuo accesso non è attivo. Chiedi a chi amministra il gestionale.'); }
      return { ...p, utente, accesso };
    }
    const amministra = async () => { const p = await chi(); if (p.ruolo !== 'amministratore') throw new Rifiuto(403, 'Questa parte è riservata a chi amministra.'); return p; };
    const dati = async (p, versione = null) => { const r = await db('g_leggi', { p_persona: p.id, p_versione: versione }); return { ...r, utente: { nome: p.nome, email: p.email, ruolo: p.ruolo } }; };
    const elenco = async p => ({ persone: (await db('g_persone', {})).map(x => ({ ...x, io: x.id === p.id })) });
    async function link(id, ore) { const t = segreto(), scade = await db('g_link', { p_id: id, p_impronta: await impronta(t), p_ore: ore }); if (!scade) throw new Rifiuto(400, 'Questo accesso è sospeso.'); return { link: `/gestionale/#invito=${t}`, scade }; }
    const invito = async t => { const i = typeof t === 'string' && /^[\w-]{40,60}$/.test(t) && await db('g_invito', { p_impronta: await impronta(t) }); if (!i) throw new Rifiuto(404, 'Il link non è più valido: fattene mandare uno nuovo.'); return i; };

    const calendari = async () => ({ calendari: await db('g_calendari', {}) }), carte = async () => ({ documenti: await db('g_documenti', {}) });
    const AZIONI = {
      battito: async () => { await db('g_battito', {}); await aggiorna(); return { ok: true }; },
      richiesta: async c => { const { id, ...b } = richiesta(c, await db('g_prezzi', {})); await db('g_richiesta', { p_id: 'x' + crypto.randomUUID().replaceAll('-', ''), p: b }); return { ok: true }; },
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
        const s = typeof c.email === 'string' && typeof c.password === 'string' && await accessi.entra(c.email.trim().toLowerCase(), c.password); if (!s) throw new Rifiuto(400, 'Email o password non corrette.');
        const p = await db('g_persona', { p_utente: s.utente }); if (!p) { await accessi.esci(s.accesso); throw new Rifiuto(403, 'Il tuo accesso non è attivo. Chiedi a chi amministra il gestionale.'); }
        apri(s); return dati(p);
      },
      invito: async c => { const { nome, email } = await invito(c.gettone); return { nome, email }; },
      async scegli(c) {
        const i = await invito(c.gettone), pw = password(c.password), utente = i.utente ?? await accessi.crea(i.email, pw); if (i.utente) await accessi.cambia(utente, pw);
        if (!await db('g_invito_usa', { p_impronta: await impronta(c.gettone), p_utente: utente })) throw new Rifiuto(404, 'Il link non è più valido: fattene mandare uno nuovo.');
        const s = await accessi.entra(i.email, pw); await accessi.esci(s.accesso, 'others'); apri(s); return dati(await db('g_persona', { p_utente: utente }));
      },
      async esci() { const a = letto(ACCESSO); if (a) await accessi.esci(a).catch(() => {}); chiudi(); return { ok: true }; },
      salva: async c => { const p = await chi(), r = await db('g_salva', { p_persona: p.id, p_mod: convalida(c.modifiche) }); return { ...r, utente: { nome: p.nome, email: p.email, ruolo: p.ruolo } }; },
      async password(c) {
        const p = await chi(), pw = password(c.nuova); if (typeof c.attuale !== 'string' || !await accessi.entra(p.email, c.attuale)) throw new Rifiuto(400, 'La password attuale non è corretta.');
        await accessi.cambia(p.utente, pw); const s = await accessi.entra(p.email, pw); await accessi.esci(s.accesso, 'others'); apri(s); return { ok: true };
      },
      persone: async () => elenco(await amministra()),
      async 'persona-nuova'(c) { const p = await amministra(), x = persona(c), id = await db('g_persona_nuova', { p_nome: x.nome, p_email: x.email, p_ruolo: x.ruolo }); return { ...await link(id, ORE_INVITO), ...await elenco(p) }; },
      async 'persona-link'(c) { const p = await amministra(), id = uuid(c.id), x = (await db('g_persone', {})).find(y => y.id === id); if (!x) throw new Rifiuto(404, 'Persona non trovata.'); return { ...await link(id, x.entrata ? ORE_PASSWORD : ORE_INVITO), ...await elenco(p) }; },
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
      const ics = req.method === 'GET' && new URL(req.url).searchParams.get('ics');
      if (ics) { const u = /^[\w-]{40,60}(\.ics)?$/.test(ics) && await db('g_uscita', { p_gettone: ics.replace(/\.ics$/, '') }); return u ? new Response(scrivi(u), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'inline; filename="calendario.ics"', 'x-robots-tag': 'noindex' } }) : new Response('Calendario non trovato', { status: 404 }); }
      if (req.method === 'GET') return risposta(200, await dati(await chi(), new URL(req.url).searchParams.get('versione')));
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
