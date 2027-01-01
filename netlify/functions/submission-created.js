// Parte a ogni richiesta dal modulo del sito e manda le email con Gmail: l'avviso ad Alex e Graziella e la conferma di ricezione all'ospite.
// Servono GMAIL_USER e GMAIL_APP_PASSWORD tra le variabili del progetto. SEND_GUEST_EMAIL=0 spegne quella all'ospite.
const nodemailer = require('nodemailer');
const { ownerEmail, guestEmail } = require('../../lib/email-template');

exports.handler = async event => {
  const { payload } = JSON.parse(event.body || '{}');
  if (!payload || payload.form_name !== 'prenotazione') return { statusCode: 200, body: 'ignored' };
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) { console.log('Gmail credentials not set, skipping'); return { statusCode: 200, body: 'not configured' }; }
  const d = { ...(payload.data || {}) };
  const mail = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
  const from = `"Il Terrazzo delle Rondini" <${user}>`;
  const o = ownerEmail(d);
  await mail.sendMail({ from, to: process.env.NOTIFY_TO || user, replyTo: d.email || undefined, subject: o.subject, html: o.html });
  if (process.env.SEND_GUEST_EMAIL !== '0' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '')) {
    const g = guestEmail(d);
    await mail.sendMail({ from, to: d.email, replyTo: user, subject: g.subject, html: g.html, text: g.text });
  }
  return { statusCode: 200, body: 'sent' };
};
