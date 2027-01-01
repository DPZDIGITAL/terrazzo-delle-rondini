// Spedizione delle email agli ospiti con Gmail. Chi può spedire e a chi lo decide il gestionale su Supabase: qui si compone la grafica e si invia.
import { createHash, createHmac } from 'node:crypto';
import nodemailer from 'nodemailer';
import Email from '../gestionale/email.js';

const SUPABASE = 'https://zpaemtdifpvqjifncfcd.supabase.co/functions/v1/gestionale';
const json = (stato, corpo, biscotti = []) => { const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' }); for (const c of biscotti) h.append('set-cookie', c); return new Response(JSON.stringify(corpo), { status: stato, headers: h }); };
const impronta = t => createHash('sha256').update(t).digest('hex');
// La chiave dei saluti automatici si ricava dal segreto che sta solo su Netlify: sul gestionale resta la sua impronta
const chiave = segreto => createHmac('sha256', segreto).update('rondini-posta').digest('hex');
const spiega = e => e?.code === 'EAUTH' ? 'Gmail non accetta l\'accesso: la password per le app è da rifare.' : e?.code === 'EENVELOPE' ? 'L\'indirizzo email non è valido.' : 'Gmail non risponde: riprova tra poco.';

export function posta({ env = process.env, prendi = fetch, trasporto = o => nodemailer.createTransport(o), url = SUPABASE } = {}) {
  const pronta = () => !!(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);
  async function chiama(corpo, { cookie = '', origin = Email.SITO } = {}) {
    const r = await prendi(url, { method: 'POST', headers: { 'content-type': 'application/json', origin, ...(cookie && { cookie }) }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(8000) });
    return { s: r.status, d: await r.json().catch(() => ({})), c: r.headers.getSetCookie() };
  }
  const casella = () => trasporto({ service: 'gmail', auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD }, connectionTimeout: 6000, greetingTimeout: 6000, socketTimeout: 10000 });
  // Spedisce e scrive com'è andata
  async function manda(r, x) {
    const o = { l: x.lingua, oggetto: x.oggetto, testo: x.testo, importo: x.importo, imp: r.imp, checkin: r.gettone && `${Email.SITO}/checkin/#${r.gettone}` }; let errore = null;
    try { await casella().sendMail({ from: { name: 'Il Terrazzo delle Rondini', address: env.GMAIL_USER }, to: r.pren.email, replyTo: env.GMAIL_USER, subject: x.oggetto, html: Email.html(x.tipo, r.pren, o), text: Email.semplice(x.tipo, r.pren, o) }); }
    catch (e) { console.error('Posta', e?.code, e?.responseCode); errore = spiega(e); }
    const esito = { azione: 'email-esito', id: r.id, ok: !errore, errore, oggetto: x.oggetto, testo: x.testo }; for (let i = 0; i < 2; i++) try { if ((await chiama(esito)).s === 200) break; } catch { /* un altro tentativo */ }
    return errore;
  }
  return {
    // POST /api/email dal gestionale: { azione: 'invia', id, tipo, lingua, oggetto, testo, importo } oppure { azione: 'auto', attivi }
    async servi(req) {
      if (req.method !== 'POST') return json(405, { errore: 'Metodo non previsto' });
      const chi = { cookie: req.headers.get('cookie') ?? '', origin: req.headers.get('origin') ?? 'null' };
      try {
        const t = await req.text(); let c; try { c = t.length < 30000 && JSON.parse(t); } catch { /* sotto */ } if (!c || typeof c !== 'object') return json(400, { errore: 'Dati non leggibili' });
        if (c.azione === 'auto' && c.attivi === false) { const r = await chiama({ azione: 'saluti-auto', impronta: null }, chi); return json(r.s, r.d, r.c); }
        if (!pronta() || c.azione === 'auto' && !env.CONFIRM_SECRET) return json(503, { errore: 'La casella Gmail non è ancora collegata al sito.' });
        if (c.azione === 'auto') { const r = await chiama({ azione: 'saluti-auto', impronta: impronta(chiave(env.CONFIRM_SECRET)) }, chi); return json(r.s, r.d, r.c); }
        if (c.azione !== 'invia' || !Object.hasOwn(Email.TIPI, c.tipo)) return json(400, { errore: 'Azione non prevista' });
        const x = { id: c.id, tipo: c.tipo, lingua: c.lingua, oggetto: c.oggetto, testo: c.testo, importo: c.importo ?? null }, r = await chiama({ azione: 'email-prepara', ...x }, chi); if (r.s !== 200) return json(r.s, r.d, r.c);
        const errore = await manda(r.d, x); return json(errore ? 502 : 200, errore ? { errore } : { ok: true }, r.c);
      } catch (e) { console.error('Posta', e?.name); return json(502, { errore: 'Il server non risponde: riprova tra poco.' }); }
    },
    // Dal giro programmato: i saluti di chi è partito, se qualcuno li ha accesi
    async automatici() {
      if (!pronta() || !env.CONFIRM_SECRET) return 0; const r = await chiama({ azione: 'posta-coda', chiave: chiave(env.CONFIRM_SECRET) }); if (r.s !== 200) { console.error('Coda non letta', r.s); return 0; }
      for (const m of r.d.coda) { const lingua = Email.lingua(m.pren); await manda(m, { tipo: 'saluti', lingua, importo: null, ...Email.bozza('saluti', m.pren, { l: lingua, imp: m.imp }) }); } return r.d.coda.length;
    }
  };
}
