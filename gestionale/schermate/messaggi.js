/* ---------- Messaggi ---------- */
const SENZAPOSTA = 'Le risposte degli ospiti arrivano nella vostra Gmail. Per scrivere a un ospite apri la sua prenotazione e premi Email.';
const posta = () => [...S.posta].sort((a, b) => b.msgs.at(-1).quando - a.msgs.at(-1).quando);
const fa = t => { const m = Math.max(1, Math.round((Date.now() - t) / 6e4)); return m < 60 ? `${m} min fa` : m < 1440 ? `${plur(Math.round(m / 60), 'ora', 'ore')} fa` : `${plur(Math.round(m / 1440), 'giorno', 'giorni')} fa`; };
const vocePosta = c => { const b = cerca(c.pren), u = c.msgs.at(-1); return `<button type="button" class="riga${c.letto ? '' : ' nuovo'}" data-a="conv" data-id="${c.id}" aria-current="${v.conv === c.id}"><i style="background:${CANALI[b.canale]?.col}"></i><span><b>${e(b.nome)}</b><small>${u.chi === 'noi' ? 'Voi: ' : ''}${e(u.testo)}</small></span><em>${fa(u.quando)}</em></button>`; };
const MESIEN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], INGLESE = { app: 'Apartment', due: 'Nido and Volo rooms', nido: 'Nido room', volo: 'Volo room' };
const riempi = (t, b, en = false, checkin = '') => t.replace(/{(\w+)}/g, (_, k) => ({ nome: b.nome.split(' ')[0], soluzione: en ? INGLESE[b.sol] : SOLUZIONI[b.sol].nome, dal: `${D(b.dal).getDate()} ${(en ? MESIEN : MESI)[D(b.dal).getMonth()]}`, al: `${D(b.al).getDate()} ${(en ? MESIEN : MESI)[D(b.al).getMonth()]}`, totale: euro(b.totale), mappa: MAPPA, checkin, recensione: b.canale === 'airbnb' ? (en ? ', right on Airbnb.' : ', direttamente su Airbnb.') : `: ${S.imp.saluti.link || Email.RECENSIONI}\n` })[k] ?? '').replace(/\b([Dd]al|al|il) (8|11) /g, (x, p, n) => en ? x : `${{ dal: "dall'", Dal: "Dall'", al: "all'", il: "l'" }[p]}${n} `);
function messaggi() {
  const c = S.posta.find(x => x.id === v.conv), b = c && cerca(c.pren);
  return `<div class="posta${c ? ' aperta' : ''}"><section class="w piatto lista">${posta().map(vocePosta).join('') || `<p class="vuoto">${SENZAPOSTA}</p>`}</section><section class="w conv">${c ? `<header><button class="tondo indietro" data-a="conv" data-id="" aria-label="Torna ai messaggi">‹</button><div><h2>${e(b.nome)}</h2><small>${SOLUZIONI[b.sol].nome}, ${breve(b.dal)} – ${breve(b.al)}</small></div>${stato(b)}<button class="btn g" data-a="apri" data-id="${b.id}">Prenotazione</button></header>
  <div class="bolle">${c.msgs.map(m => `<div class="${m.chi}"><p>${e(m.testo)}</p><small>${fa(m.quando)}</small></div>`).join('')}</div>
  <div class="chips">${MODELLI.map((m, i) => m.testo.includes('{checkin}') ? '' : `<button class="chip" data-a="modello" data-i="${i}">${m.nome}</button>`).join('')}</div>
  <label class="vh" for="risposta">Risposta</label><textarea id="risposta" rows="4" placeholder="Scrivi a ${e(primo(b))}"></textarea>
  <div class="barraf fine"><span class="nota" id="nota-invio">In questa prova la risposta non parte davvero.</span><button class="btn g" data-a="bozza" id="bozza">Scrivila con l'AI</button><button class="btn" data-a="rispondi">Invia risposta</button></div>` : '<p class="vuoto centro">Scegli un messaggio per leggerlo e rispondere.</p>'}</section></div>`;
}

