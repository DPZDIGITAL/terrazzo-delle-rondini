// Opened from the "Conferma la prenotazione" button in the owners' email.
// GET shows the booking and a short form (total, message); POST sends the confirmed email to the guest.
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { confirmedEmail, esc, day, shell, row } = require('../../lib/email-template');

const page = (title, inner) => ({ statusCode: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }, body: shell(title, `<tr><td style="padding:24px">${inner}</td></tr>`) });
const verify = (data, sig) => {
  const good = crypto.createHmac('sha256', process.env.CONFIRM_SECRET || '').update(data || '').digest('base64url');
  return process.env.CONFIRM_SECRET && sig && good.length === sig.length && crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig));
};

exports.handler = async event => {
  const isPost = event.httpMethod === 'POST';
  const body = isPost ? new URLSearchParams(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body || '') : null;
  const q = event.queryStringParameters || {};
  const data = isPost ? body.get('d') : q.d, sig = isPost ? body.get('s') : q.s;
  if (!verify(data, sig)) return page('Link non valido', '<p style="font-size:16px">Questo link non è valido o è stato modificato.</p>');
  const d = JSON.parse(Buffer.from(data, 'base64url').toString());

  // I vecchi link firmati smettono di valere a soggiorno finito
  if (!(d.partenza >= new Date().toISOString().slice(0, 10))) return page('Link scaduto', '<p style="font-size:16px">Questo soggiorno è già finito: il link non vale più.</p>');

  if (!isPost) {
    return page('Conferma prenotazione', `
<div style="font-family:Georgia,serif;font-size:24px;color:#045050;margin-bottom:12px">Confermare la prenotazione di ${esc(d.nome)}?</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row('Soluzione', esc(d.soluzione))}${row('Date', `${day(d.arrivo)} → ${day(d.partenza)}`)}${row('Ospiti', esc(d.ospiti))}${row('Prezzo indicato', esc(d.prezzo))}${row('Email ospite', esc(d.email))}
</table>
<form method="post" style="margin-top:18px">
<input type="hidden" name="d" value="${esc(data)}"><input type="hidden" name="s" value="${esc(sig)}">
<label style="display:block;font-size:14px;color:#566966;margin-bottom:6px">Totale del soggiorno (comparirà nell'email)</label>
<input name="totale" placeholder="es. 480 €" style="width:100%;box-sizing:border-box;font-size:16px;padding:12px;border:1px solid #cfdcd9;border-radius:8px;margin-bottom:14px">
<label style="display:block;font-size:14px;color:#566966;margin-bottom:6px">Messaggio per l'ospite (facoltativo)</label>
<textarea name="messaggio" rows="4" style="width:100%;box-sizing:border-box;font-size:16px;padding:12px;border:1px solid #cfdcd9;border-radius:8px;margin-bottom:16px"></textarea>
<button style="background:#045050;color:#fff;border:0;border-radius:999px;font-size:16px;font-weight:bold;padding:14px 24px;cursor:pointer">Invia la conferma all'ospite</button>
</form>`);
  }

  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return page('Non configurato', '<p>Manca la configurazione Gmail del sito.</p>');
  const m = confirmedEmail(d, { totale: (body.get('totale') || '').slice(0, 60), messaggio: (body.get('messaggio') || '').slice(0, 2000) });
  const mail = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
  await mail.sendMail({ from: `"Il Terrazzo delle Rondini" <${user}>`, to: d.email, bcc: user, replyTo: user, subject: m.subject, html: m.html, text: m.text });
  return page('Conferma inviata', `<div style="font-family:Georgia,serif;font-size:24px;color:#045050">Fatto!</div><p style="font-size:16px">L'email di conferma è stata inviata a ${esc(d.email)}. Ne trovate una copia anche nella vostra casella.</p>`);
};
