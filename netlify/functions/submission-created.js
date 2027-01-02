// Parte a ogni richiesta dal modulo del sito e manda le email con Gmail: l'avviso ad Alex e Graziella e la conferma di ricezione all'ospite.
// Servono GMAIL_USER e GMAIL_APP_PASSWORD tra le variabili del progetto. SEND_GUEST_EMAIL=0 spegne quella all'ospite.
const nodemailer = require('nodemailer');
const { ownerEmail, guestEmail, perOspite } = require('../../lib/email-template');
const { SITO } = require('../../gestionale/email.js');
// Quante risposte automatiche sono già partite lo sa il gestionale. Se non risponde si spedisce lo stesso: meglio una in più che un ospite senza risposta.
const posso = async email => { try { const r = await fetch('https://zpaemtdifpvqjifncfcd.supabase.co/functions/v1/gestionale', { method: 'POST', headers: { 'content-type': 'application/json', origin: SITO }, body: JSON.stringify({ azione: 'risposta', email }), signal: AbortSignal.timeout(4000) }); return !r.ok || (await r.json()).si === true; } catch { return true; } };

exports.handler = async event => {
  const { payload } = JSON.parse(event.body || '{}');
  if (!payload || payload.form_name !== 'prenotazione') return { statusCode: 200, body: 'ignored' };
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) { console.log('Gmail credentials not set, skipping'); return { statusCode: 200, body: 'not configured' }; }
  const d = { ...(payload.data || {}) };
  const mail = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
  const from = `"Il Terrazzo delle Rondini" <${user}>`;
  const o = ownerEmail(d), ospite = perOspite(d);
  await mail.sendMail({ from, to: process.env.NOTIFY_TO || user, replyTo: ospite?.email, subject: o.subject, html: o.html });
  if (process.env.SEND_GUEST_EMAIL !== '0' && ospite && await posso(ospite.email)) {
    const g = guestEmail(ospite);
    await mail.sendMail({ from, to: ospite.email, replyTo: user, subject: g.subject, html: g.html, text: g.text });
  }
  return { statusCode: 200, body: 'sent' };
};
