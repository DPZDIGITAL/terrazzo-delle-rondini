// API del gestionale: chi può entrare, lettura e scrittura dell'archivio, copie giornaliere.
import { Rifiuto, applica, iniziale } from './regole.mjs';

const CHIAVE = 'archivio', GIORNI_COPIE = 60, MAX_CORPO = 5_000_000;
const risposta = (stato, corpo, h = {}) => new Response(corpo === null ? null : JSON.stringify(corpo), { status: stato, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', ...h } });

// GESTIONALE_UTENTI = "email=Nome, email=Nome". Se manca, non entra nessuno.
export const utenti = testo => new Map((testo || '').split(',').map(x => x.split('=').map(y => y.trim())).filter(([e, n]) => e?.includes('@') && n).map(([e, n]) => [e.toLowerCase(), n]));

export function crea({ identita, magazzino, ammessi, oggi = () => new Date().toISOString().slice(0, 10) }) {
  const leggi = async st => (await st.getWithMetadata(CHIAVE, { type: 'json', consistency: 'strong' })) ?? { data: null, etag: null };
  const perChi = (s, u, etag) => { const { utenti: tutti, ...dati } = s; return { stato: { ...dati, widget: tutti[u.email]?.widget ?? null }, versione: etag, utente: u }; };
  async function copia(st, dati) {
    const { modified } = await st.setJSON(`copie/${oggi()}`, dati, { onlyIfNew: true }); if (!modified) return;
    const limite = new Date(Date.parse(oggi()) - GIORNI_COPIE * 864e5).toISOString().slice(0, 10), { blobs } = await st.list({ prefix: 'copie/' });
    for (const { key } of blobs) if (key.slice(6) < limite) await st.delete(key);
  }
  return async (req, contesto) => {
    try {
      const id = identita(req, contesto), chi = await id.utente(), email = chi?.email?.toLowerCase(); if (!email) return risposta(401, { errore: 'Devi entrare con email e password.' });
      const nome = ammessi().get(email); if (!nome) return risposta(403, { errore: 'Questa email non può aprire il gestionale.' });
      // Se qualcuno riaprisse per sbaglio le iscrizioni libere, l'archivio resta chiuso.
      if (!await id.soloInvito()) return risposta(503, { errore: 'Accesso sospeso: le iscrizioni devono essere solo su invito.' });
      const u = { email, nome }, st = magazzino(contesto);
      if (req.method === 'GET') {
        const { data, etag } = await leggi(st), conosciuta = new URL(req.url).searchParams.get('versione');
        if (etag && conosciuta === etag) return risposta(200, { uguale: true });
        return risposta(200, perChi(data ?? iniziale(), u, etag));
      }
      if (req.method !== 'POST') return risposta(405, { errore: 'Metodo non previsto' });
      // Un altro sito non può far salvare qualcosa usando la sessione aperta nel browser.
      if (req.headers.get('origin') !== new URL(req.url).origin) return risposta(403, { errore: 'Richiesta non valida.' });
      const corpo = await req.text(); if (corpo.length > MAX_CORPO) return risposta(413, { errore: 'Troppi dati: prova con una foto più piccola.' });
      let m; try { m = JSON.parse(corpo); } catch { return risposta(400, { errore: 'Dati non leggibili' }); }
      // Se l'altra persona salva nello stesso istante, la scrittura fallisce e si riprova sul dato aggiornato.
      for (let i = 0; i < 6; i++) {
        const { data, etag } = await leggi(st), nuovo = applica(data ?? iniziale(), m, email);
        const esito = await st.setJSON(CHIAVE, nuovo, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
        if (esito.modified) { if (data) await copia(st, data).catch(e => console.error('Copia giornaliera non riuscita', e.message)); return risposta(200, perChi(nuovo, u, esito.etag)); }
        await new Promise(f => setTimeout(f, 40 * (i + 1)));
      }
      return risposta(503, { errore: 'Archivio occupato, riprovo tra poco.' });
    } catch (e) {
      if (e instanceof Rifiuto) return risposta(e.stato, { errore: e.message });
      console.error('Gestionale', e?.name, e?.message); return risposta(500, { errore: 'Qualcosa non ha funzionato.' });
    }
  };
}
