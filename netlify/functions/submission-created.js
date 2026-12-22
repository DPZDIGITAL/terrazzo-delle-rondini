// Runs on every Netlify Forms submission and sends the designed emails through Gmail.
// Needs GMAIL_USER and GMAIL_APP_PASSWORD in the project's environment variables.
// CONFIRM_SECRET (any long random text) adds the "Conferma la prenotazione" button.
// SEND_GUEST_EMAIL=1 also sends the "request received" email to the guest.
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const { ownerEmail, guestEmail } = require('../../lib/email-template');

exports.handler = async event => {
  const { payload } = JSON.parse(event.body || '{}');
  if (!payload || payload.form_name !== 'prenotazione') return { statusCode: 200, body: 'ignored' };
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) { console.log('Gmail credentials not set, skipping'); return { statusCode: 200, body: 'not configured' }; }
  const d = { ...(payload.data || {}) };
  // signed link for the owners to confirm the booking to the guest
  if (process.env.CONFIRM_SECRET && d.email) {
    const keep = ['nome', 'email', 'soluzione', 'arrivo', 'partenza', 'ospiti', 'prezzo'];
    const data = Buffer.from(JSON.stringify(Object.fromEntries(keep.map(k => [k, d[k] || ''])))).toString('base64url');
    const sig = crypto.createHmac('sha256', process.env.CONFIRM_SECRET).update(data).digest('base64url');
    d.confirmUrl = `${process.env.URL || 'https://terrazzo-delle-rondini.netlify.app'}/.netlify/functions/conferma?d=${data}&s=${sig}`;
  }
  const mail = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
  const from = `"Il Terrazzo delle Rondini" <${user}>`;
  const o = ownerEmail(d);
  await mail.sendMail({ from, to: process.env.NOTIFY_TO || user, replyTo: d.email || undefined, subject: o.subject, html: o.html });
  if (process.env.SEND_GUEST_EMAIL === '1' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '')) {
    const g = guestEmail(d);
    await mail.sendMail({ from, to: d.email, subject: g.subject, html: g.html });
  }
  return { statusCode: 200, body: 'sent' };
};
