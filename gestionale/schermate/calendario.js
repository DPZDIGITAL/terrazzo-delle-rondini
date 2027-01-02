/* ---------- Calendario ---------- */
function linea(da, n, mini) {
  const a = piu(da, n), vis = S.pren.filter(b => b.stato !== 'annullata' && b.dal < a && b.al >= da && !(b.al === da && diff(da, b.al) < 0));
  const T = oggi(), giorni = [...Array(n)].map((_, i) => piu(da, i));
  const barra = (b, riga) => {
    const i = Math.max(0, diff(da, b.dal) * 2 + 1), j = Math.min(n * 2, diff(da, b.al) * 2 + 1); if (j <= i) return '';
    return `<button type="button" class="barra ${b.stato}" data-a="apri" data-id="${b.id}" style="grid-row:${riga};grid-column:${i + 2}/${j + 2};--c:${b.canale ? CANALI[b.canale].col : 'var(--soft)'}" title="${e(b.nome)}, ${SOLUZIONI[b.sol].nome}, ${breve(b.dal)} – ${breve(b.al)}"><span>${e(j - i < 5 ? b.nome.split(' ').pop() : b.nome)}${b.sol === 'app' ? '<small>Appartamento</small>' : ''}</span></button>`;
  };
  const rich = [], corsie = [];
  vis.filter(b => b.stato === 'richiesta').sort((x, y) => x.dal < y.dal ? -1 : 1).forEach(b => { let k = corsie.findIndex(f => f <= b.dal); if (k < 0) k = corsie.length; corsie[k] = b.al; rich.push([b, k]); });
  return `<div class="scroll"><div class="linea${mini ? ' mini' : ''}" style="--n:${n * 2};--r:${corsie.length}">
    ${giorni.map((g, i) => `<div class="gg${g === T ? ' oggi' : ''}${[0, 6].includes(D(g).getDay()) ? ' we' : ''}" style="grid-column:${i * 2 + 2}/span 2"><small>${GIORNI[D(g).getDay()]}</small>${D(g).getDate()}</div>`).join('')}
    ${['nido', 'volo'].map((s, r) => `<div class="et" style="grid-row:${r + 2}">${STANZE[s].replace('Stanza ', '')}</div>` + giorni.map((g, i) => `<button type="button" tabindex="-1" class="cella${g === T ? ' oggi' : ''}${[0, 6].includes(D(g).getDay()) ? ' we' : ''}" style="grid-row:${r + 2};grid-column:${i * 2 + 2}/span 2" data-a="nuova" data-sol="${s}" data-dal="${g}" aria-label="Nuova prenotazione ${STANZE[s]} ${lunga(g)}"></button>`).join('')).join('')}
    ${corsie.map((_, k) => `<div class="et rich" style="grid-row:${k + 4}">${k ? '' : 'Richieste'}</div>`).join('')}
    ${vis.filter(occupa).map(b => barra(b, stanzeDi(b).length > 1 ? '2/4' : b.sol === 'nido' ? 2 : 3)).join('')}
    ${rich.map(([b, k]) => barra(b, k + 4)).join('')}
  </div></div>`;
}
const legenda = () => `<div class="legenda">${Object.keys(CANALI).map(punto).join('')}<span class="can"><i class="tratt"></i>Da confermare</span><span class="can"><i class="righe"></i>Chiuso</span></div>`;
function meseGriglia() {
  const [Y, M] = v.mese.split('-').map(Number), primoG = `${v.mese}-01`, vuoti = (D(primoG).getDay() + 6) % 7, n = new Date(Y, M, 0).getDate();
  let h = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map(x => `<div class="tg">${x}</div>`).join('') + '<div></div>'.repeat(vuoti);
  for (let i = 0; i < n; i++) {
    const g = piu(primoG, i), qui = s => S.pren.find(b => occupa(b) && b.dal <= g && b.al > g && stanzeDi(b).includes(s));
    const r = S.pren.some(b => b.stato === 'richiesta' && b.dal <= g && b.al > g);
    h += `<button type="button" class="dg${g === oggi() ? ' oggi' : ''}${g === v.giorno ? ' sel' : ''}" data-a="giorno" data-g="${g}"><b>${i + 1}</b>${r ? '<em aria-label="richiesta"></em>' : ''}${['nido', 'volo'].map(s => { const b = qui(s); return `<i style="${b ? `background:${b.canale ? CANALI[b.canale].col : 'var(--soft)'}` : ''}"></i>`; }).join('')}</button>`;
  }
  const g = v.giorno, l = S.pren.filter(b => b.stato !== 'annullata' && b.dal <= g && b.al >= g);
  return `<div class="duecol"><div class="mese">${h}</div><section class="w"><h2>${lunga(g)}</h2>${l.length ? l.map(b => riga(b, b.dal === g ? 'arriva' : b.al === g ? 'parte' : '')).join('') : '<p class="vuoto">La casa è libera.</p>'}
    <button class="btn g" data-a="nuova" data-dal="${g}">Prenota questo giorno</button><p class="nota">In ogni giorno la prima riga è la Stanza Nido, la seconda la Stanza Volo.</p></section></div>`;
}
const riga = (b, x = '') => `<button type="button" class="riga" data-a="apri" data-id="${b.id}"><i style="background:${b.canale ? CANALI[b.canale].col : 'var(--soft)'}"></i><span><b>${e(b.nome)}</b><small>${SOLUZIONI[b.sol].nome}${b.ospiti ? ', ' + plur(b.ospiti, 'ospite', 'ospiti') : ''} · ${breve(b.dal)} – ${breve(b.al)}</small></span>${x ? `<em>${x}</em>` : ''}</button>`;
const nomeMese = m => `${MESI[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const calendario = () => {
  const [Y, M] = v.mese.split('-').map(Number), n = new Date(Y, M, 0).getDate();
  return `<div class="barraf"><div class="passi"><button class="tondo" data-a="mese" data-n="-1" aria-label="Mese prima">‹</button><h2>${nomeMese(v.mese)}</h2><button class="tondo" data-a="mese" data-n="1" aria-label="Mese dopo">›</button><button class="btn g" data-a="mese" data-n="0">Oggi</button></div>
    <span class="nota">Occupazione ${occupazione(v.mese).quota}%</span>
    <div class="seg">${[['stanze', 'Per stanza'], ['mese', 'Mese']].map(([k, t]) => `<button data-a="cal" data-k="${k}" aria-pressed="${v.cal === k}">${t}</button>`).join('')}</div>
    <button class="btn g" data-a="chiudi">Chiudi delle date</button></div>
  ${v.cal === 'stanze' ? `<section class="w piatto">${linea(`${v.mese}-01`, n)}</section><p class="nota">Tocca una casella vuota per prenotare quel giorno. L'appartamento occupa sempre tutte e due le stanze.</p>` : meseGriglia()}
  ${legenda()}
  <section class="w salvia"><h2>È libero? Quanto costa?</h2><div class="riga4">${campo('q-dal', 'Arrivo', v.qd || piu(oggi(), 11), 'date')}${campo('q-al', 'Partenza', v.qa || piu(oggi(), 13), 'date')}${campo('q-osp', 'Ospiti', v.qo || 2, 'number', 'min="1" max="8"')}</div><div id="q-esito"></div></section>`;
};
function esitoLibero() {
  const dal = v.qd = $('q-dal').value, al = v.qa = $('q-al').value, o = v.qo = +$('q-osp').value;
  if (!dal || !al || al <= dal) return $('q-esito').innerHTML = '<p class="vuoto">Scegli una partenza dopo l\'arrivo.</p>';
  $('q-esito').innerHTML = `<div class="esiti">${Object.entries(SOLUZIONI).filter(([, s]) => s.max >= o && !(s === SOLUZIONI.due && o < 3)).map(([k, s]) => {
    const c = conflitti(k, dal, al); return `<div class="${c.length ? 'occ' : ''}"><b>${s.nome}</b>${c.length ? `<span>Occupato: ${e(c[0].nome)}</span>` : `<strong>${euro(prezzoTotale(k, o, dal, al))}</strong><span>${plur(diff(dal, al), 'notte', 'notti')}</span><button class="btn" data-a="nuova" data-sol="${k}" data-dal="${dal}" data-al="${al}" data-osp="${o}">Prenota</button>`}</div>`;
  }).join('')}</div>`;
}

