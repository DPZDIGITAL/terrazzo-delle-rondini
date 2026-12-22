// HTML for the booking emails. Everything the guest typed is escaped.
const SITE = 'https://terrazzo-delle-rondini.netlify.app';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const day = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : esc(s); };
const nightsOf = (a, b) => { const n = Math.round((Date.parse(b) - Date.parse(a)) / 864e5); return n > 0 ? n : null; };

const shell = (title, inner) => `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;background:#f3f6f5;font-family:Helvetica,Arial,sans-serif;color:#1e3331">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8e6">
<tr><td align="center" style="padding:28px 24px 18px;border-bottom:1px solid #e2e8e6">
<img src="${SITE}/img/logo.png" width="130" alt="Il Terrazzo delle Rondini, Bed &amp; Breakfast a Lapedona" style="display:block;width:130px;height:auto;margin:0 auto">
</td></tr>
${inner}
<tr><td style="padding:18px 24px;background:#073836;color:#bcd2ce;font-size:12px;line-height:1.6" align="center">
Via Madonna Manù 51, 63823 Lapedona (FM)<br>Alex 392 358 4154 · Graziella 347 591 0138<br>
<a href="${SITE}" style="color:#9fd6cf">terrazzo-delle-rondini.netlify.app</a></td></tr>
</table></td></tr></table></body></html>`;

const row = (k, v) => v ? `<tr><td style="padding:9px 0;color:#566966;font-size:14px;width:38%;vertical-align:top;border-bottom:1px solid #eef2f1">${esc(k)}</td><td style="padding:9px 0;font-size:15px;font-weight:bold;border-bottom:1px solid #eef2f1">${v}</td></tr>` : '';
const btn = (href, label, bg, fg) => `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:${fg};text-decoration:none;font-weight:bold;font-size:15px;padding:12px 20px;border-radius:999px;margin:4px 4px 0 0">${esc(label)}</a>`;

// email for Alex and Graziella
function ownerEmail(d) {
  const n = nightsOf(d.arrivo, d.partenza);
  const kids = +d.bambini || 0;
  const inner = `<tr><td style="padding:24px">
<div style="font-size:13px;color:#0b6b66;font-weight:bold;letter-spacing:.06em;text-transform:uppercase">Nuova richiesta di prenotazione</div>
<div style="font-family:Georgia,serif;font-size:26px;color:#045050;margin:6px 0 4px">${esc(d.nome)}</div>
<div style="font-size:16px;margin-bottom:16px">${esc(d.soluzione)} · ${day(d.arrivo)} → ${day(d.partenza)}${n ? ` · ${n} ${n === 1 ? 'notte' : 'notti'}` : ''}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row('Ospiti', esc(d.ospiti) + (kids ? `, di cui ${kids} bambini` : ''))}
${row('Prezzo', esc(d.prezzo || 'da confermare'))}
${row('Telefono', esc(d.telefono))}
${row('Email', `<a href="mailto:${esc(d.email)}" style="color:#045050">${esc(d.email)}</a>`)}
${row('Richieste', esc(d.note).replace(/\n/g, '<br>'))}
</table>
<div style="margin-top:20px">
${d.confirmUrl ? btn(d.confirmUrl, 'Conferma la prenotazione', '#045050', '#ffffff') : ''}
${d.whatsapp ? btn(d.whatsapp, 'Rispondi su WhatsApp', '#25d366', '#0b3d22') : ''}
${d.email ? btn(`mailto:${d.email}?subject=${encodeURIComponent('La tua richiesta al Terrazzo delle Rondini')}`, 'Rispondi via email', '#ffffff', '#045050') : ''}
</div>
<div style="font-size:12px;color:#566966;margin-top:18px">"Conferma la prenotazione" apre una pagina dove scrivete il totale e inviate all'ospite l'email di conferma. Ricordate: appartamento e stanze sono le stesse camere, controllate le date prima di confermare.</div>
</td></tr>`;
  return { subject: `Nuova prenotazione: ${d.nome || 'ospite'}, ${day(d.arrivo)} – ${day(d.partenza)}`.replace(/&amp;/g, '&'), html: shell('Nuova prenotazione', inner) };
}

// confirmation for the guest that the request arrived (not yet a booking)
function guestEmail(d) {
  const n = nightsOf(d.arrivo, d.partenza);
  const inner = `<tr><td style="padding:24px">
<div style="font-family:Georgia,serif;font-size:24px;color:#045050;margin-bottom:10px">Grazie ${esc((d.nome || '').split(' ')[0])}, abbiamo ricevuto la tua richiesta!</div>
<p style="font-size:15px;line-height:1.6;margin:0 0 16px">Ti risponderemo al più presto per confermare disponibilità e prezzo. La prenotazione sarà valida solo dopo la nostra conferma.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;border-radius:10px;padding:6px 16px">
${row('Soluzione', esc(d.soluzione))}
${row('Arrivo', day(d.arrivo) + ' (check-in dalle 13:00)')}
${row('Partenza', day(d.partenza) + ' (check-out entro le 10:00)')}
${row('Notti', n ? String(n) : '')}
${row('Ospiti', esc(d.ospiti))}
${row('Prezzo indicativo', esc(d.prezzo || 'da confermare'))}
</table>
<p style="font-size:15px;line-height:1.6;margin:18px 0 6px">Per qualsiasi domanda scrivici:</p>
${btn('https://wa.me/393923584154', 'WhatsApp Alex', '#25d366', '#0b3d22')}${btn('https://wa.me/393475910138', 'WhatsApp Graziella', '#25d366', '#0b3d22')}
<p style="font-size:14px;color:#566966;margin:18px 0 0">A presto,<br>Alex e Graziella</p>
</td></tr>`;
  return { subject: 'Abbiamo ricevuto la tua richiesta · Il Terrazzo delle Rondini', html: shell('Richiesta ricevuta', inner) };
}

// sent when Alex or Graziella press "Conferma" in their email
function confirmedEmail(d, extra = {}) {
  const n = nightsOf(d.arrivo, d.partenza);
  const inner = `<tr><td style="padding:24px">
<div style="display:inline-block;background:#e6f2ef;color:#045050;font-weight:bold;font-size:13px;padding:6px 12px;border-radius:999px;margin-bottom:12px">✓ Prenotazione confermata</div>
<div style="font-family:Georgia,serif;font-size:24px;color:#045050;margin-bottom:10px">Ti aspettiamo, ${esc((d.nome || '').split(' ')[0])}!</div>
<p style="font-size:15px;line-height:1.6;margin:0 0 16px">La tua prenotazione al Terrazzo delle Rondini è confermata. Ecco il riepilogo:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;border-radius:10px;padding:6px 16px">
${row('Soluzione', esc(d.soluzione))}
${row('Arrivo', day(d.arrivo) + ' (check-in dalle 13:00)')}
${row('Partenza', day(d.partenza) + ' (check-out entro le 10:00)')}
${row('Notti', n ? String(n) : '')}
${row('Ospiti', esc(d.ospiti))}
${row('Totale', esc(extra.totale || ''))}
</table>
${extra.messaggio ? `<p style="font-size:15px;line-height:1.6;margin:16px 0 0">${esc(extra.messaggio).replace(/\n/g, '<br>')}</p>` : ''}
<p style="font-size:15px;line-height:1.6;margin:18px 0 6px"><b>Indirizzo:</b> Via Madonna Manù 51, 63823 Lapedona (FM). Parcheggio privato in casa.</p>
${btn('https://www.google.com/maps/search/?api=1&query=Via+Madonna+Man%C3%B9+51+Lapedona+FM', 'Apri su Google Maps', '#045050', '#ffffff')}
<p style="font-size:15px;line-height:1.6;margin:18px 0 6px">Per qualsiasi cosa scrivici:</p>
${btn('https://wa.me/393923584154', 'WhatsApp Alex', '#25d366', '#0b3d22')}${btn('https://wa.me/393475910138', 'WhatsApp Graziella', '#25d366', '#0b3d22')}
<p style="font-size:14px;color:#566966;margin:18px 0 0">A presto,<br>Alex e Graziella</p>
</td></tr>`;
  return { subject: 'Prenotazione confermata · Il Terrazzo delle Rondini', html: shell('Prenotazione confermata', inner) };
}

module.exports = { ownerEmail, guestEmail, confirmedEmail, esc, day, shell, row, btn };
