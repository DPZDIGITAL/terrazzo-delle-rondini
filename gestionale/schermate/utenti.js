/* ---------- Utenti ---------- */
const RUOLI = { amministratore: ['Amministratore', 'Vede e modifica tutto, e decide chi entra'], collaboratore: ['Collaboratore', 'Vede e modifica tutto, tranne gli utenti'] };
const quando = t => { const d = new Date(t); return `${d.getDate()} ${MESI[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
let persone = PROVA ? [{ id: 'a', nome: 'Alex', email: 'alex@esempio.it', ruolo: 'amministratore', attiva: true, entrata: true, ultimo: Date.now() - 6e5, io: true }, { id: 'g', nome: 'Graziella', email: 'graziella@esempio.it', ruolo: 'amministratore', attiva: true, entrata: true, ultimo: Date.now() - 864e5 }] : null;
const vociUtenti = () => persone ? persone.map(p => `<div class="stanza"><div><b>${e(p.nome)}${p.io ? ' (tu)' : ''}</b><small>${e(p.email)}</small><small>${RUOLI[p.ruolo][0]}, ${!p.entrata ? p.link ? `invito valido fino al ${quando(p.link)}` : 'invito scaduto' : p.ultimo ? `ultimo accesso ${quando(p.ultimo)}` : 'nessun accesso finora'}</small></div><span class="stato s-${!p.attiva ? 'no' : p.entrata ? 'ok' : 'attesa'}">${!p.attiva ? 'Sospeso' : p.entrata ? 'Attivo' : 'Invitato'}</span><button class="btn g" data-a="u-apri" data-id="${p.id}" aria-label="Gestisci ${e(p.nome)}">Gestisci</button></div>`).join('') : '<p class="vuoto">Carico gli utenti…</p>';
function utenti() {
  if (!capo()) return '<section class="w"><p class="vuoto">Solo chi amministra può gestire gli utenti.</p></section>';
  if (!PROVA) Archivio.chiedi({ azione: 'persone' }).then(r => { persone = r.persone; if ($('utenti')) $('utenti').innerHTML = vociUtenti(); }, err => { if ($('utenti') && !persone) $('utenti').innerHTML = `<p class="vuoto">${e(err.message)}</p>`; });
  return `<div class="barraf fine"><button class="btn" data-a="u-nuovo">Aggiungi una persona</button></div><div class="griglia"><section class="w l8"><h2>Chi può entrare</h2><div id="utenti">${vociUtenti()}</div></section>
  <section class="w l4 salvia"><h2>Come funziona</h2><p>Aggiungi una persona e mandale il link personale, per esempio su WhatsApp. Con quel link sceglie la sua password.</p><p>L'invito vale 7 giorni e si usa una volta sola. Chi lo riceve entra al posto suo, quindi mandalo solo alla persona giusta.</p><p>Se qualcuno dimentica la password, apri Gestisci e crea un nuovo link.</p></section></div>`;
}
const ruoli = val => `<label class="c" for="u-ruolo"><span>Ruolo</span>${sel('u-ruolo', Object.entries(RUOLI).map(([k, [n, t]]) => [k, `${n}: ${t.toLowerCase()}`]), val)}</label>`;
const linkPronto = (nome, r) => apriF(`${testaF(`Link per ${nome}`)}<p>Mandalo solo a ${e(nome)}. Vale fino al ${quando(r.scade)} e si usa una volta sola. Dopo che chiudi questa finestra non si può rivedere, ma puoi crearne un altro.</p><label class="c" for="u-link"><span>Link personale</span><input id="u-link" readonly value="${e(location.origin + r.link)}"></label><footer><button class="btn g" data-a="via">Chiudi</button><button class="btn" data-a="u-copia">Copia il link</button></footer>`);
async function utente(azione, bene) {
  if (PROVA) { chiudiF(); return avviso('Nella versione di prova gli utenti non si cambiano'); }
  const tasti = $('finestra').querySelectorAll('button'); tasti.forEach(b => b.disabled = true);
  try { const r = await Archivio.chiedi(azione); persone = r.persone; if ($('utenti')) $('utenti').innerHTML = vociUtenti(); bene(r); } catch (err) { if ($('u-esito')) $('u-esito').textContent = err.message; else avviso(err.message); tasti.forEach(b => b.disabled = false); }
}

