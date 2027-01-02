/* ---------- Avvio ---------- */
const VISTE = { panoramica, calendario, prenotazioni, ospiti, messaggi, saluti, fare, movimenti, conti: contab, muse: sezioneMuse, sito, attivita, utenti, impostazioni };
let dove;
function disegna(daCapo) {
  indicizza();
  const k = VISTE[location.hash.slice(1)] ? location.hash.slice(1) : 'panoramica', nuova = daCapo === true || k !== dove; dove = k;
  const attesa = S.pren.filter(b => b.stato === 'richiesta').length, letti = S.posta.filter(c => !c.letto).length, n = { prenotazioni: attesa, messaggi: letti, saluti: daSalutare().length, fare: S.fare.filter(f => !f.fatto && f.quando <= oggi()).length, muse: PROVA ? 0 : Archivio.muse() };
  const voce = ([s, t]) => `<a href="#${s}" ${s === k ? 'aria-current="page"' : ''}>${ico(s)}<span>${t}</span>${n[s] ? `<b>${n[s]}</b>` : ''}</a>`;
  if (!PROVA) $('chi-sei').innerHTML = `<span class="ini">${e(Archivio.utente().nome[0])}</span><span><b>${e(Archivio.utente().nome)}</b><small>${RUOLI[Archivio.utente().ruolo][0]}</small></span><button class="btn g mini" data-a="esci">Esci</button>`;
  $('menu').innerHTML = SEZIONI.filter(([s]) => s !== 'utenti' || capo()).map(voce).join(''); const tot = Object.values(n).reduce((a, b) => a + b, 0); $('quanti').textContent = tot || ''; $('quanti').hidden = !tot;
  if (nuova) { $('titolo').innerHTML = `${ico(k)}<span>${SEZIONI.find(s => s[0] === k)[1]}</span>`; $('titolo').querySelectorAll('.ico *').forEach(x => x.setAttribute('pathLength', 1)); }
  const f = document.activeElement?.dataset, chiave = f?.a && V.contains(document.activeElement) ? `[data-a="${f.a}"]${['id', 'k', 'w', 'g', 's', 'n', 'i'].filter(x => f[x]).map(x => `[data-${x}="${CSS.escape(f[x])}"]`).join('')}` : '';
  V.className = nuova ? 'entra' : ''; V.innerHTML = VISTE[k](); if (chiave) V.querySelector(chiave)?.focus({ preventScroll: true });
  if (k === 'calendario') { esitoLibero(); const o = V.querySelector('.gg.oggi'); if (o) o.closest('.scroll').scrollLeft = o.offsetLeft - 160; }
  if (k === 'panoramica') { const s = V.querySelector('.scena'); if (s) Casa3D.monta(s, { nido: inCasa('nido')?.id, volo: inCasa('volo')?.id }); }
  if (nuova) { scrollTo(0, 0); conta(); svela(); }
}
addEventListener('hashchange', () => { if (PROVA || Archivio.utente()) disegna(); });
if (PROVA) { carica(); disegna(); } else Archivio.avvia({ ridisegna: disegna, dillo: t => avviso(t) });
