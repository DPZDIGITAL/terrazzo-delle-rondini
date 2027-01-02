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

// Avvisi di sicurezza a chi usa il gestionale. Nessun pulsante: così nessuno si abitua a entrare da un link ricevuto per email.
const AVVISI = {
  codice: ['Il tuo codice per entrare', 'Ecco il codice per entrare nel gestionale da un dispositivo nuovo. Vale dieci minuti.'],
  bloccato: ['Troppi tentativi di entrare', 'Qualcuno ha sbagliato più volte la password del tuo accesso. I nuovi tentativi da dispositivi sconosciuti sono fermi per un po\'. Da quelli che usi già puoi entrare come sempre.'],
  password: ['Password cambiata', 'La password del tuo accesso è stata cambiata e gli altri dispositivi sono usciti.'],
  link: ['Nuovo link per la tua password', '{chi} ha creato un link per farti scegliere una nuova password.'],
  persona: ['Nuova persona nel gestionale', '{chi} ha aggiunto una persona che può entrare nel gestionale. Chi è lo vedi nella sezione Utenti.'],
  muse: ['Nuova chiave per Muse', '{chi} ha creato una chiave che permette a Muse di lavorare nel gestionale. La trovi nella sezione Muse.']
};
export function avviso(a, codice) {
  const [titolo, frase] = AVVISI[a.tipo], testo = frase.replace('{chi}', a.chi), quando = new Date(a.quando).toLocaleString('it-IT', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Rome' });
  const cosa = a.tipo === 'codice' ? 'Non darlo a nessuno, nemmeno a chi dice di essere noi. Se non stai entrando tu, qualcuno conosce la tua password: apri il gestionale dal tuo solito indirizzo e cambiala in Impostazioni.' : `Se ${a.tipo === 'link' || a.io ? 'eri tu' : 'lo sapevi già'}${a.tipo === 'link' ? ' a chiederlo' : ''}, non devi fare nulla. Altrimenti apri il gestionale dal tuo solito indirizzo, vai in Impostazioni, cambia la password e tocca "Esci dagli altri dispositivi".`;
  const r = [['Quando', quando], ['Dispositivo', a.dispositivo], ['Indirizzo di rete', a.ip]].filter(x => x[1]), p = t => `<p style="font-size:16px;line-height:1.6;margin:0 0 14px">${Email.esc(t)}</p>`;
  return { subject: `${titolo} · Il Terrazzo delle Rondini`, text: [`Ciao ${a.nome},`, testo, ...(codice ? [codice] : []), r.map(x => x.join(': ')).join('\n'), cosa].join('\n\n'),
    html: Email.guscio(titolo, `<tr><td style="padding:28px 26px 26px"><div style="font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.25;color:#045050;margin-bottom:14px">${titolo}</div>${p(`Ciao ${a.nome}, ${testo.charAt(0).toLowerCase() + testo.slice(1)}`)}${codice ? `<p style="font-family:Consolas,Menlo,monospace;font-size:34px;letter-spacing:6px;font-weight:bold;color:#045050;margin:6px 0 18px">${Email.esc(codice)}</p>` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f1;border-radius:14px;margin:8px 0 20px"><tr><td style="padding:6px 18px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${r.map(([k, v]) => Email.riga(k, Email.esc(v))).join('')}</table></td></tr></table>${p(cosa)}</td></tr>`) };
}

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
        // Lo chiama il gestionale su Supabase. Senza un avviso vero da spedire non succede niente.
        if (c.azione === 'avviso') {
          if (!pronta()) return json(503, { errore: 'Casella non collegata' });
          const { d } = await chiama({ azione: 'avviso-prendi', id: c.id }), a = d.avviso, codice = /^\d{6}$/.test(c.codice ?? '') ? c.codice : null; if (!a || (a.tipo === 'codice') !== !!codice) return json(200, { spedita: false });
          await casella().sendMail({ from: { name: 'Il Terrazzo delle Rondini', address: env.GMAIL_USER }, to: a.email, ...avviso(a, codice) }); await chiama({ azione: 'avviso-inviato', id: c.id }).catch(() => {}); return json(200, { spedita: true });
        }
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
