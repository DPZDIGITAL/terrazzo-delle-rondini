{
  const $ = i => document.getElementById(i);

  // menu: burger on phones, dropdown for B&B
  const nav = $('nav'), burger = $('burger'), ddb = $('ddb'), dd = $('dd');
  burger.addEventListener('click', () => {
    const o = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', o);
    burger.setAttribute('aria-label', o ? 'Chiudi il menu' : 'Apri il menu');
  });
  ddb.addEventListener('click', () => {
    const o = dd.classList.toggle('open');
    ddb.setAttribute('aria-expanded', o);
  });
  document.addEventListener('click', e => { if (!dd.contains(e.target)) { dd.classList.remove('open'); ddb.setAttribute('aria-expanded', false); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { dd.classList.remove('open'); nav.classList.remove('open'); burger.setAttribute('aria-expanded', false); } });
  document.querySelectorAll('#links a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open')));

  // dates: no past days, departure after arrival
  const pad = n => String(n).padStart(2, '0'), d = new Date();
  const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const pair = (a, b) => {
    if (!$(a)) return;
    $(a).min = today; $(b).min = today;
    $(a).addEventListener('change', () => { $(b).min = $(a).value || today; if ($(b).value && $(b).value <= $(a).value) $(b).value = ''; });
  };
  pair('arr', 'par'); pair('b-arr', 'b-par');

  // Disponibilità in tempo reale: il gestionale dice solo quali giorni sono occupati, senza altri dati
  const SOL = { app: 'Appartamento', nido: 'B&B, Stanza Nido (quadrupla)', volo: 'B&B, Stanza Volo (matrimoniale)' };
  const NOME = { app: "l'appartamento", nido: 'la Stanza Nido', volo: 'la Stanza Volo' };
  const chiave = v => /^Appartamento/.test(v) ? 'app' : /Nido/.test(v) ? 'nido' : /Volo/.test(v) ? 'volo' : null;
  let occupato = null;
  const carica = () => occupato ??= fetch('/api/sito?occupato=1', { credentials: 'omit', signal: AbortSignal.timeout(7000) })
    .then(r => r.ok ? r.json() : Promise.reject()).then(o => o && typeof o === 'object' ? o : Promise.reject()).catch(() => null);
  // al = giorno di partenza, escluso
  const libero = (o, k, a, b) => !(o[k] || []).some(([x, y]) => x < b && a < y);
  const piu = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const breve = s => new Date(s + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
  const dal = s => { const t = breve(s); return /^(1|8|11) /.test(t) ? `dall'${t}` : `dal ${t}`; };
  const OSPITI = { app: 8, nido: 4, volo: 2 };
  // box = dove scrivere; sol, arr, par, osp = id dei campi; invio = pulsante da fermare se le date sono prese
  const controllo = (box, sol, arr, par, osp, invio) => {
    if (!$(box)) return;
    let giro = 0;
    const scegli = (k, a, b) => { $(sol).value = SOL[k]; if (a) { $(arr).value = a; $(par).min = a; $(par).value = b; } [sol, arr, par].forEach(id => $(id).dispatchEvent(new Event('change', { bubbles: true }))); };
    const bottone = (testo, fa) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'alt'; x.textContent = testo; x.addEventListener('click', fa); return x; };
    const aggiorna = async () => {
      const el = $(box), k = chiave($(sol).value), a = $(arr).value, b = $(par).value, n = +($(osp)?.value || 1), mio = ++giro;
      el.className = el.className.replace(/\s*(ok|no|forse)\b/g, ''); if (invio) $(invio).disabled = false;
      if (!k || !a || !b || b <= a) { el.hidden = true; return; }
      el.hidden = false; el.textContent = 'Controllo le date…';
      const o = await carica(); if (mio !== giro) return;
      el.textContent = '';
      if (!o) { el.classList.add('forse'); el.textContent = 'Non riesco a controllare le date adesso: inviate pure la richiesta, vi confermiamo noi la disponibilità.'; return; }
      if (libero(o, k, a, b)) { el.classList.add('ok'); el.textContent = `Libero: ${NOME[k]} è disponibile ${dal(a)} al ${breve(b)}. Inviate la richiesta e ve la confermiamo noi.`; return; }
      el.classList.add('no'); if (invio) $(invio).disabled = true;
      el.append(`Queste date non sono libere per ${NOME[k]}.`);
      const altre = Object.keys(SOL).filter(j => j !== k && OSPITI[j] >= n && libero(o, j, a, b));
      const notti = Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
      let prossime = null;
      for (let i = 1; i <= 90 && !prossime; i++) for (const s of [i, -i]) { const x = piu(a, s); if (x >= today && libero(o, k, x, piu(x, notti))) { prossime = x; break; } }
      const scelte = document.createElement('span'); scelte.className = 'alts';
      altre.forEach(j => scelte.append(bottone(`${SOL[j].replace(/^B&B, | \(.*\)$/g, '')}: libera`, () => scegli(j))));
      if (prossime) scelte.append(bottone(`Stesse notti ${dal(prossime)} al ${breve(piu(prossime, notti))}`, () => scegli(k, prossime, piu(prossime, notti))));
      if (scelte.childElementCount) { el.append(' Potete scegliere:'); el.append(scelte); }
      else el.append(' Scriveteci su WhatsApp e cerchiamo insieme un\'altra soluzione.');
    };
    [sol, arr, par, osp].forEach(id => $(id)?.addEventListener('change', aggiorna));
    aggiorna();
  };
  controllo('f-disp', 'cam', 'arr', 'par', 'osp', null);
  controllo('b-disp', 'b-sol', 'b-arr', 'b-par', 'b-osp', 'b-send');
  // dalla home si va avanti solo con date libere o non controllabili
  $('f')?.addEventListener('submit', e => { if ($('f-disp')?.classList.contains('no')) { e.preventDefault(); $('f-disp').scrollIntoView({ block: 'center' }); } });

  // home: services
  if ($('ag')) {
    const ic = {
      park: '<rect x="6" y="4" width="36" height="40" rx="7"/><path d="M19 34V14h7a6 6 0 0 1 0 12h-7"/>',
      terr: '<circle cx="35" cy="12" r="5"/><path d="M4 26h40M8 26v14M16 26v14M24 26v14M32 26v14M40 26v14"/>',
      beach: '<path d="M6 24a18 12 0 0 1 36 0z"/><path d="M24 24v18M4 42h40"/>',
      bath: '<path d="M6 24h36v6a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8z"/><path d="M11 24V11a4 4 0 0 1 8 0"/>',
      kit: '<path d="M10 22h28v4a12 12 0 0 1-12 12h-4a12 12 0 0 1-12-12z"/><path d="M38 24h4M18 10c0 3 3 3 3 6M26 10c0 3 3 3 3 6"/>',
      sofa: '<rect x="6" y="20" width="36" height="14" rx="4"/><path d="M10 20v-6a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v6M10 34v4M38 34v4"/>',
      wifi: '<path d="M6 19a26 26 0 0 1 36 0M12 26a17 17 0 0 1 24 0M18 33a8 8 0 0 1 12 0"/><circle cx="24" cy="39" r="1.5"/>',
      snow: '<path d="M24 4v40M7 14l34 20M41 14L7 34"/>',
      sun: '<path d="M8 36l10-20h12l10 20M14 36v6M34 36v6"/><circle cx="36" cy="10" r="4"/>',
      wash: '<rect x="8" y="4" width="32" height="40" rx="4"/><circle cx="24" cy="27" r="9"/><path d="M8 12h32M14 8h4"/>',
      grill: '<path d="M10 18h28a14 14 0 0 1-28 0zM17 32l-4 12M31 32l4 12M24 32v12M18 6c-2 3 2 5 0 8M26 6c-2 3 2 5 0 8M34 6c-2 3 2 5 0 8"/>',
      ev: '<rect x="10" y="6" width="20" height="36" rx="3"/><path d="M22 14l-5 9h6l-5 9M30 18h4a4 4 0 0 1 4 4v12a3 3 0 0 0 6 0V16l-4-4"/>',
      paw: '<circle cx="14" cy="18" r="4"/><circle cx="24" cy="12" r="4"/><circle cx="34" cy="18" r="4"/><path d="M14 36c0-8 5-12 10-12s10 4 10 12c0 4-5 4-10 2-5 2-10 2-10-2z"/>'
    };
    const svg = k => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[k]}</svg>`;
    $('ag').innerHTML = [
      ['terr', 'Terrazzo panoramico con sdraio'], ['park', 'Parcheggio privato'], ['bath', 'Due bagni'], ['kit', 'Sala cucina attrezzata'],
      ['sofa', 'Salottino con divano'], ['snow', 'Aria condizionata calda e fredda'], ['wifi', 'Wi-Fi gratuito'], ['paw', 'Animali ammessi'], ['wash', 'Lavatrice su richiesta'], ['beach', 'Mare a 5 minuti'], ['grill', 'Giardino recintato e barbecue'], ['ev', 'Colonnina per auto elettrica']
    ].map(([k, t]) => `<div>${svg(k)}${t}</div>`).join('');
  }

  // where: distances
  if ($('dl')) {
    $('dl').innerHTML = [
      ['Mare', 'Spiagge di Pedaso e Marina di Altidona', '5 min'],
      ['Autostrada A14', 'Casello di Pedaso', '9 km · 12 min'],
      ['Pedaso', 'Centro e stazione ferroviaria', '9 km · 11 min'],
      ['Fermo', 'Centro storico', '11 km · 15 min'],
      ['Porto San Giorgio', 'Porto e lungomare', '13 km · 16 min'],
      ['Aeroporto', 'Ancona Falconara', '90 km · 1 h']
    ].map(([a, b, c]) => `<div><span>${a}<small>${b}</small></span><b>${c}</b></div>`).join('');
  }

  // contacts: prefill from the home bar or room buttons, then send
  if ($('bf')) {
    const q = new URLSearchParams(location.search);
    const set = (id, v) => { if (!v) return; const el = $(id); if (el.tagName !== 'SELECT' || [...el.options].some(o => o.value === v)) el.value = v; };
    set('b-sol', q.get('s')); set('b-arr', q.get('arr')); set('b-par', q.get('par')); set('b-osp', q.get('osp'));
    if ($('b-arr').value) $('b-par').min = $('b-arr').value;
    // price per night for the chosen dates, solution and guests (no stay total, as Alex asked)
    const SEASON = m => (m === 7 || m === 8) ? 2 : (m === 6 || m === 9) ? 1 : 0;
    const SNAME = ['bassa stagione', 'media stagione', 'alta stagione'];
    const LIST = { 2: [50, 60, 75], 3: [70, 80, 95], 4: [85, 100, 115] }, LISTAPT = [90, 120, 160];
    const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    const nightly = (sol, g, k) => {
      // prices published by the owners, if any (contenuti.js)
      const P = window.SITO?.prezzi, ROOM = P ? { 2: P.c2, 3: P.c3, 4: P.c4 } : LIST, APT = P ? P.app : LISTAPT;
      if (/^Appartamento/.test(sol)) return g > 8 ? null : APT[k];
      if (/Nido/.test(sol)) return g > 4 ? null : ROOM[Math.max(2, g)][k];
      if (/Volo/.test(sol)) return g > 2 ? null : ROOM[2][k];
      return null;
    };
    const limit = sol => /^Appartamento/.test(sol) ? 8 : /Nido/.test(sol) ? 4 : /Volo/.test(sol) ? 2 : 8;
    const showPrice = () => {
      const box = $('b-price'), sol = $('b-sol').value, g = +$('b-osp').value, a = $('b-arr').value, b = $('b-par').value;
      box.classList.remove('warn'); $('b-pfield').value = '';
      if (!a || !b || b <= a) { box.hidden = true; return; }
      if (nightly(sol, g, 0) == null) {
        box.hidden = false; box.classList.add('warn');
        box.textContent = `Questa soluzione ospita al massimo ${limit(sol)} persone: scegliete un'altra soluzione o meno ospiti.`;
        return;
      }
      // one line per season touched by the stay, in date order
      const parts = []; let d = new Date(a + 'T12:00'); const end = new Date(b + 'T12:00');
      while (d < end) {
        const k = SEASON(d.getMonth() + 1), last = parts[parts.length - 1];
        if (!last || last.k !== k) parts.push({ k, from: new Date(d) });
        d.setDate(d.getDate() + 1);
      }
      box.hidden = false; box.textContent = '';
      const lines = parts.map((p, i) => `${nightly(sol, g, p.k)} € a notte` + (parts.length > 1 ? ` dal ${p.from.getDate()} ${MONTHS[p.from.getMonth()]}` : '') + ` (${SNAME[p.k]})`);
      lines.forEach((l, i) => { const row = document.createElement('div'); const m = l.match(/^(\d+ €)(.*)$/); const bb = document.createElement('b'); bb.textContent = m[1]; row.append(bb, m[2]); box.appendChild(row); });
      const note = document.createElement('small');
      note.textContent = 'Colazione non inclusa. Confermiamo noi disponibilità e prezzo.';
      box.appendChild(note);
      $('b-pfield').value = lines.join('; ');
    };
    ['b-sol', 'b-osp', 'b-arr', 'b-par'].forEach(id => $(id).addEventListener('change', showPrice));
    $('b-sol').dispatchEvent(new Event('change')); // prezzo e disponibilità per i dati arrivati dalla home
    const fmt = s => s ? new Date(s + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    $('bf').addEventListener('submit', async e => {
      e.preventDefault();
      for (const c of e.target.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=date]),textarea')) c.value = c.value.trim();
      if (!e.target.reportValidity()) return;
      if ($('b-par').value <= $('b-arr').value) { $('b-st').textContent = "La partenza deve essere dopo l'arrivo."; $('b-par').focus(); return; }
      // a readable summary first in the notification email, plus a WhatsApp link to answer the guest
      const nights = Math.round((new Date($('b-par').value + 'T12:00') - new Date($('b-arr').value + 'T12:00')) / 864e5);
      const kids = +$('b-bam').value;
      $('b-sum-field').value = `${$('b-nome').value} · ${$('b-sol').value} · dal ${fmt($('b-arr').value)} al ${fmt($('b-par').value)} (${nights} ${nights === 1 ? 'notte' : 'notti'}) · ${$('b-osp').value} ospiti${kids ? `, di cui ${kids} bambini` : ''} · ${$('b-pfield').value || 'prezzo da confermare'} · tel. ${$('b-tel').value}`;
      let digits = $('b-tel').value.replace(/\D/g, '');
      if (digits.startsWith('00')) digits = digits.slice(2);
      else if (digits.length === 10 && digits.startsWith('3')) digits = '39' + digits;
      $('b-wa-field').value = digits.length >= 9 ? `https://wa.me/${digits}` : '';
      const btn = $('b-send'); btn.disabled = true; $('b-st').textContent = 'Invio in corso...';
      try {
        const campi = Object.fromEntries(new FormData(e.target));
        // La richiesta va per email (Netlify) e nell'archivio: basta che ne arrivi una
        const [r, g] = await Promise.all([fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(e.target)).toString() }), fetch('/api/sito', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...campi, azione: 'richiesta' }), signal: AbortSignal.timeout(15000) })].map(p => p.catch(() => ({}))));
        if (!r.ok && !g.ok) throw new Error(r.status);
        $('b-sum').textContent = `${$('b-sol').value}, dal ${fmt($('b-arr').value)} al ${fmt($('b-par').value)}, ${$('b-osp').value} ospiti. Riceverete risposta a ${$('b-mail').value}.`;
        e.target.reset(); e.target.hidden = true; $('b-ok-box').hidden = false; $('b-ok-box').scrollIntoView({ block: 'center' });
      } catch {
        $('b-st').textContent = 'Invio non riuscito. Riprovate o scriveteci a ilterrazzodellerondini@gmail.com.';
      } finally { btn.disabled = false; }
    });
  }
}

// reveal sections as they come into view, and the swallow that follows the scroll
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = document.querySelectorAll('.band h2, .band .sub, .room, .stz article, .box, .roomrow, .sc, .ag, .dl, .ccards > div, .bform, .lg > div');
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => { if (el.getBoundingClientRect().top > innerHeight * .9) { el.classList.add('rv'); io.observe(el); } });
  }

  const b = document.createElement('div');
  b.id = 'swal'; b.setAttribute('aria-hidden', 'true');
  // three wing positions drawn for the site: mid, up, down
  b.innerHTML = ['mid', 'up', 'down'].map((n, k) => `<img src="img/rondine-${n}.png" alt="" width="260" height="263"${k ? '' : ' class="f"'}>`).join('');
  const frames = [...b.children];
  document.body.appendChild(b);

  // The swallow lives in the empty bands between sections: while one of those gaps
  // passes the middle of the screen it flies in from one side, crosses inside the gap
  // and leaves from the other. The rest of the time it is off screen.
  let gaps = [];
  const measure = () => {
    const bands = [...document.querySelectorAll('header.hero, header.phead, .book, .band, footer')];
    const blocks = bands.map(el => {
      const w = el.matches('.book') ? el : (el.querySelector(':scope > .w') || el);
      const kids = [...w.children].filter(k => k.offsetHeight);
      const r = el.getBoundingClientRect();
      if (!kids.length || el.matches('header')) return { top: r.top + scrollY, bottom: (el.matches('header') ? r.bottom - 30 : r.bottom) + scrollY };
      // ignore the 26px slide-in offset of blocks not revealed yet
      const pos = (k, side) => k.getBoundingClientRect()[side] + scrollY - (k.matches('.rv:not(.in)') ? 26 : 0);
      return { top: pos(kids[0], 'top'), bottom: pos(kids[kids.length - 1], 'bottom') };
    }).sort((a, b) => a.top - b.top);
    const bh = innerWidth < 760 ? 50 : innerWidth < 1100 ? 62 : 84;
    gaps = [];
    for (let k = 1; k < blocks.length; k++) {
      const t = blocks[k - 1].bottom + 10, b = blocks[k].top - 10;
      if (b - t >= bh + 16) gaps.push({ t, b, c: (t + b) / 2, dir: gaps.length % 2 ? -1 : 1 });
    }
  };
  measure();
  addEventListener('resize', measure);
  addEventListener('load', measure);
  setTimeout(measure, 1500);

  const smooth = k => k * k * (3 - 2 * k);
  const bw = () => innerWidth < 760 ? 50 : innerWidth < 1100 ? 62 : 84;
  const t0 = performance.now(), intro = scrollY < 40 && !reduce;
  const target = () => {
    const W = innerWidth, H = innerHeight, w = bw(), off = { l: -w - 30, r: W + 30 };
    const now = (performance.now() - t0) / 1000;
    if (intro && now < 3.2 && scrollY < 40) {
      // first visit: one pass across the top of the page
      const k = smooth(Math.min(1, now / 3.2));
      return { tx: off.l + (off.r - off.l) * k, ty: H * .2 + Math.sin(k * Math.PI * 2) * 22, s: .9 + .2 * Math.sin(k * Math.PI), vis: true };
    }
    const A = scrollY + H * .5, before = H * .35, after = H * .2;
    for (const g of gaps) {
      if (A < g.c - before) return { tx: g.dir > 0 ? off.l : off.r, ty: g.c - scrollY, s: 1, vis: false };
      if (A <= g.c + after) {
        const k = smooth((A - (g.c - before)) / (before + after));
        const from = g.dir > 0 ? off.l : off.r, to = g.dir > 0 ? off.r : off.l;
        const amp = Math.max(0, (g.b - g.t) / 2 - w * .5 - 4);
        return { tx: from + (to - from) * k, ty: g.c - scrollY - w * .5 - Math.sin(k * Math.PI * 2) * Math.min(amp, 26), s: .85 + .25 * Math.sin(k * Math.PI), vis: true };
      }
    }
    return { tx: off.r, ty: H * .5, s: 1, vis: false };
  };

  let x, y, sc = 1, ang = 0, head = 1, lx, ly;
  ({ tx: x, ty: y } = target()); lx = x; ly = y;
  const tick = () => {
    const { tx, ty, s, vis } = target();
    // jump straight to an off-screen start point so it never drifts across the text
    if (!vis && (x < -bw() || x > innerWidth)) { x = tx; y = ty; }
    x += (tx - x) * .12; y += (ty - y) * .12; sc += (s - sc) * .1;
    const vx = x - lx, vy = y - ly; lx = x; ly = y;
    const sp = Math.hypot(vx, vy);
    if (Math.abs(vx) > .4) head = vx > 0 ? 1 : -1;
    // tilt gently towards the direction of flight (the drawing already climbs a little)
    const want = sp > .3 ? Math.max(-18, Math.min(22, Math.atan2(vy, Math.abs(vx) + 4) * 30)) : 0;
    ang += (want - ang) * .12;
    b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(sc * head).toFixed(3)},${sc.toFixed(3)}) rotate(${ang.toFixed(1)}deg)`;
    // wing beat: mid, up, mid, down while flying; wings held open when gliding
    const beat = sp > .6 ? [0, 1, 0, 2][Math.floor(performance.now() / 85) % 4] : (Math.floor(performance.now() / 85) % 30 < 4 ? [0, 1, 0, 2][Math.floor(performance.now() / 85) % 4] : 0);
    frames.forEach((f, k) => f.classList.toggle('f', k === beat));
    requestAnimationFrame(tick);
  };
  if (!reduce) { b.classList.add('on'); requestAnimationFrame(tick); }
}

// Rondi, the little assistant: ready answers to common questions, WhatsApp when it doesn't know
(() => {
  const WA = [['Alex', '393923584154'], ['Graziella', '393475910138']];
  const waLink = (num, text) => `https://wa.me/${num}?text=${encodeURIComponent(text || 'Ciao, vi scrivo dal sito del Terrazzo delle Rondini.')}`;
  const MAPS = 'https://www.google.com/maps/search/?api=1&query=43.1209,13.8059';
  // everything known about the house; k = words that point to the answer (accents removed)
  const FAQ = [
    { q: 'Sono ammessi animali?', chip: 1, k: ['animal', 'cane', 'cani', 'gatto', 'gatti', 'cagnolin', 'pet', 'dog', 'amici a quattro zampe'], a: 'Sì, gli animali sono ammessi, anche i cani, senza supplementi e senza limiti di taglia.' },
    { q: 'Quanto dista il mare?', chip: 1, k: ['mare', 'spiagg', 'lido', 'stabiliment', 'marina', 'altidona', 'bagno al mare', 'costa'], a: 'Il mare è a circa 5 minuti in auto: le spiagge più vicine sono quelle di Pedaso e Marina di Altidona.', link: ['Dove ci troviamo', 'dove-siamo.html'] },
    { q: 'Quante persone ospitate?', chip: 1, k: ['person', 'ospit', 'quanti', 'quante', 'gruppo', 'amici', 'posti letto', 'capienza', 'massimo'], a: "L'appartamento ospita fino a 8 persone. Nel B&B la Stanza Nido è per massimo 4 persone e la Stanza Volo per 2." },
    { q: 'Che differenza c\'è tra appartamento e B&B?', chip: 1, k: ['differenza', 'appartamento', 'tutta la casa', 'intera', 'soluzion', 'formula', 'b&b', 'bed'], a: "Con l'appartamento avete tutta la casa solo per voi: due stanze, divano letto, sala cucina, due bagni e terrazzo, fino a 8 persone. Con il B&B prenotate una singola stanza (Nido o Volo), ognuna con il suo bagno privato.", link: ["Vedi l'appartamento", 'appartamento.html'] },
    { q: 'Com\'è la Stanza Nido?', k: ['nido', 'quadrupla', 'stanza grande', 'castello'], a: 'La Stanza Nido è la più grande: letto matrimoniale e letto a castello, fino a 4 persone, con bagno privato e aria condizionata. Perfetta per le famiglie.', link: ['Vedi la Stanza Nido', 'bnb.html#nido'] },
    { q: 'Com\'è la Stanza Volo?', k: ['volo', 'matrimonial', 'doppia', 'singol', 'coppia', 'due letti', 'letti separati'], a: 'La Stanza Volo è per 2 persone: letto matrimoniale oppure due letti singoli, a vostra scelta, con bagno privato e aria condizionata.', link: ['Vedi la Stanza Volo', 'bnb.html#volo'] },
    { q: 'Che letti ci sono?', k: ['letto', 'letti', 'dormire', 'divano letto', 'divano', 'materass'], a: "Stanza Nido: letto matrimoniale e letto a castello. Stanza Volo: matrimoniale oppure due singoli, a scelta. Nell'appartamento c'è in più un divano letto matrimoniale." },
    { q: 'Come sono i bagni?', k: ['bagn', 'doccia', 'vasca', 'bidet', 'bide', 'wc', 'toilette', 'servizi igienici'], a: "Ci sono due bagni: uno con vasca e uno con doccia, entrambi con water, bidè e lavandino. Nel B&B ogni stanza ha il suo bagno privato, riservato solo a voi: non è dentro la camera ma a pochi passi. La Stanza Nido ha il bagno con vasca, la Stanza Volo quello con doccia." },
    { q: 'Si può cucinare?', chip: 1, k: ['cucin', 'frigo', 'fornell', 'pentol', 'piatti', 'utensil', 'cena', 'pranzo', 'mangiare'], a: "Sì, la sala cucina ha tavolo da pranzo, frigorifero, cucina con fornelli, utensili e tutto il necessario per cucinare. Sul terrazzo ci sono tavolini e sedie per mangiare all'aperto." },
    { q: 'Com\'è il terrazzo?', k: ['terrazz', 'balcon', 'esterno', 'aperto', 'sdraio', 'sole', 'panoram', 'vista'], a: "Il terrazzo è panoramico, sulle colline: ci sono tavolini e sedie per mangiare all'aperto e sdraio per rilassarsi o prendere il sole." },
    { q: "C'è il parcheggio?", chip: 1, k: ['parchegg', 'auto', 'macchina', 'posteggi', 'garage', 'moto', 'camper'], a: 'Sì, la casa ha un parcheggio privato per gli ospiti.' },
    { q: "C'è l'aria condizionata?", k: ['aria', 'condizionat', 'climatizz', 'caldo', 'clima', 'fresco'], a: "Sì, c'è l'aria condizionata nelle stanze e nella sala cucina. D'estate rinfresca e d'inverno scalda." },
    { q: 'Come si riscalda d\'inverno?', k: ['riscald', 'freddo', 'invern', 'termosif', 'stufa', 'calorifer'], a: "D'inverno le stanze e la sala cucina si scaldano con i condizionatori, che funzionano anche come riscaldamento." },
    { q: "C'è il Wi-Fi?", k: ['wifi', 'wi-fi', 'internet', 'rete', 'connession', 'lavorare'], a: 'Sì, il Wi-Fi è gratuito per gli ospiti.' },
    { q: 'Ci sono spazi comuni?', k: ['salotto', 'salottino', 'saletta', 'soggiorno', 'comun', 'relax', 'tv', 'televis'], a: 'Sì: un salottino con divano per rilassarsi, la sala cucina e il terrazzo.' },
    { q: 'Va bene per i bambini?', k: ['bambin', 'figli', 'neonat', 'culla', 'famigli', 'ragazz', 'piccol'], a: 'Sì, le famiglie sono le benvenute: la Stanza Nido ha letto matrimoniale e letto a castello, e con l\'appartamento avete tutta la casa. Se vi serve, la culla è disponibile: indicatelo nella richiesta.' },
    { q: "C'è la colazione?", chip: 1, k: ['colazion', 'breakfast', 'cornett', 'caffe', 'brioche', 'mattina'], a: 'La colazione per ora non è inclusa, ma troverete qualche piccola cosa da mangiare. Potete comunque usare la sala cucina.' },
    { q: 'A che ora sono check-in e check-out?', chip: 1, k: ['check', 'orari', 'orario', 'a che ora', 'entrare', 'arrivo', 'partenza', 'lasciare', 'chiavi', 'uscire'], a: "Il check-in è dalle 15:00: se vi serve arrivare prima chiedeteci, vediamo se è possibile. Il check-out è entro le 10:00.", wa: true },
    { q: "C'è il barbecue?", k: ['barbecue', 'bbq', 'griglia', 'brace', 'grigliata', 'giardino', 'prato'], a: "Sì, c'è il barbecue e c'è anche un giardino recintato, comodo per pranzi e cene all'aperto e per chi viaggia con il cane." },
    { q: "Posso ricaricare l'auto elettrica?", k: ['elettric', 'ricaric', 'colonnina', 'tesla', 'wallbox', 'ibrida'], a: "Sì, c'è una colonnina per ricaricare l'auto elettrica." },
    { q: "C'è la lavatrice?", k: ['lavatric', 'lavare', 'lavaggio', 'bucato', 'panni', 'vestiti'], a: 'Sì, se ne avete bisogno la lavatrice c\'è: chiedetecela pure.' },
    { q: 'Asciugamani e lenzuola sono inclusi?', k: ['asciugaman', 'lenzuol', 'biancheria', 'teli', 'coperte', 'cuscin'], a: 'Sì, asciugamani e lenzuola sono inclusi.' },
    { q: "C'è un minimo di notti?", k: ['minimo', 'notti', 'notte sola', 'una notte', 'weekend', 'soggiorno breve', 'quanti giorni'], a: 'No, non c\'è un minimo di notti: potete prenotare anche una sola notte.', link: ['Richiedi disponibilità', 'contatti.html#prenota'] },
    { q: 'Quanto costa?', chip: 1, k: ['prezz', 'cost', 'tariff', 'quanto viene', 'euro', 'a notte', 'pagare', 'preventiv', 'offert', 'sconto'], a: 'Prezzi a notte. Camera per 2: 50 € in bassa stagione, 60 € in media, 75 € in alta. Camera per 3 (Stanza Nido): 70, 80 o 95 €. Camera per 4 (Stanza Nido): 85, 100 o 115 €. Appartamento intero: 90, 120 o 160 €. Bassa stagione da ottobre a maggio, media giugno e settembre, alta luglio e agosto. Colazione non inclusa.', link: ['Vedi i prezzi del B&B', 'bnb.html#prezzi'] },
    { q: 'Come si prenota?', chip: 1, k: ['prenot', 'disponib', 'libero', 'libera', 'riserv', 'date'], a: 'Compila il modulo di prenotazione con date, ospiti e soluzione: ti rispondiamo noi per confermare. Oppure scrivici su WhatsApp.', link: ['Vai al modulo', 'contatti.html#prenota'], wa: true },
    { q: 'Siete aperti in inverno?', k: ['invern', 'apert', 'period', 'stagion', 'natale', 'capodanno', 'pasqua', 'autunno', 'primavera', 'chius', 'tutto l\'anno', 'mesi', 'agosto', 'luglio', 'giugno', 'settembre'], a: "Lavoriamo soprattutto d'estate, da giugno a settembre, che è il periodo da prenotare prima. Fuori stagione la casa resta aperta su richiesta: scrivici le tue date!", wa: true },
    { q: 'Dove si trova la casa?', chip: 1, k: ['dove', 'indirizz', 'posizion', 'lapedona', 'via', 'mappa', 'maps', 'zona'], a: 'Siamo in Via Madonna Manù 51 a Lapedona (FM), un borgo sulle colline del Fermano, nelle Marche.', link: ['Apri su Google Maps', MAPS] },
    { q: 'Come si arriva in auto?', k: ['autostrad', 'a14', 'casello', 'uscita', 'arriv', 'strada', 'guidare'], a: "Dall'autostrada A14 si esce al casello di Pedaso (circa 9 km, 12 minuti) e si sale verso Lapedona.", link: ['Apri su Google Maps', MAPS] },
    { q: 'Si arriva in treno o in aereo?', k: ['treno', 'stazion', 'ferrovi', 'aereo', 'aeroport', 'volo per', 'ancona', 'falconara', 'bus', 'autobus'], a: "La stazione più vicina è Pedaso, sulla linea adriatica (circa 9 km, 11 minuti in auto). L'aeroporto più vicino è Ancona Falconara, a circa 90 km (un'ora)." },
    { q: 'Cosa c\'è da vedere vicino?', k: ['fermo', 'porto san giorgio', 'vedere', 'visitare', 'gita', 'borgh', 'dintorni', 'vicino', 'pedaso', 'escursion', 'ristorant'], a: 'Fermo con il suo centro storico è a circa 15 minuti, Porto San Giorgio con porto e lungomare a circa 16, Pedaso a 11. In estate i borghi intorno sono pieni di feste e sagre. Per consigli su ristoranti e gite chiedi pure ad Alex e Graziella.', wa: true },
    { q: 'Come vi contatto?', k: ['contatt', 'telefon', 'numero', 'chiamar', 'email', 'mail', 'whatsapp', 'scriver', 'parlare'], a: 'Alex: 392 358 4154. Graziella: 347 591 0138. Email: ilterrazzodellerondini@gmail.com. Oppure scrivici direttamente su WhatsApp:', wa: true },
  ];
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const RONDI = window.RONDI = { FAQ, WA, aggiorna: [] }; window.rondiPronta?.(); // answers edited by the owners; aggiorna = what to redraw when they change
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); // domande e risposte si scrivono dal pannello: qui sono solo testo
  const disegnaFaq = () => { const fl = document.getElementById('faq-list'); if (fl) fl.innerHTML = RONDI.FAQ.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}${f.link ? ` <a href="${f.link[1]}">${f.link[0]}</a>` : ''}</p></details>`).join(''); };
  disegnaFaq(); RONDI.aggiorna.push(disegnaFaq);
  if (sessionStorage.getItem('rondi-off')) return;

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const root = el('div', 'rondi');
  const launch = el('button', 'r-launch'); launch.type = 'button'; launch.setAttribute('aria-label', 'Apri l\'assistente');
  launch.innerHTML = '<img src="img/rondine-mid.png" alt="" width="40" height="40">';
  const hint = el('span', 'r-hint', 'Ciao! Serve aiuto?');
  const hide = el('button', 'r-hide', '×'); hide.type = 'button'; hide.setAttribute('aria-label', "Nascondi l'assistente");
  const panel = el('section', 'r-panel'); panel.hidden = true; panel.setAttribute('aria-label', 'Assistente');
  const head = el('div', 'r-head');
  head.innerHTML = '<img src="img/rondine-mid.png" alt="" width="34" height="34">';
  const ht = el('div'); ht.append(el('b', '', 'Rondi'), el('small', '', 'Assistente del Terrazzo delle Rondini'));
  const close = el('button', 'r-x', '×'); close.type = 'button'; close.setAttribute('aria-label', 'Chiudi');
  head.append(ht, close);
  const log = el('div', 'r-log'); log.setAttribute('aria-live', 'polite');
  const chips = el('div', 'r-chips');
  const form = el('form', 'r-form');
  const input = el('input'); input.placeholder = 'Scrivi una domanda...'; input.setAttribute('aria-label', 'La tua domanda'); input.autocomplete = 'off';
  const send = el('button', '', 'Invia'); send.type = 'submit';
  form.append(input, send);
  panel.append(head, log, chips, form);
  root.append(panel, hint, launch, hide);
  document.body.appendChild(root);

  const say = (text, who = 'bot') => { const m = el('div', 'r-msg ' + who, text); log.appendChild(m); log.scrollTop = log.scrollHeight; return m; };
  const waButtons = (m, text) => { const row = el('div', 'r-wa'); WA.forEach(([n, num]) => { const a = el('a', '', 'WhatsApp ' + n); a.href = waLink(num, text); a.target = '_blank'; a.rel = 'noopener'; row.appendChild(a); }); m.appendChild(row); log.scrollTop = log.scrollHeight; };
  const answer = f => {
    const m = say(f.a);
    if (f.link) { const a = el('a', 'r-link', f.link[0] + ' →'); a.href = f.link[1]; if (/^https/.test(f.link[1])) { a.target = '_blank'; a.rel = 'noopener'; } m.appendChild(a); }
    if (f.wa) waButtons(m);
    log.scrollTop = log.scrollHeight;
  };
  const domande = () => { chips.textContent = ''; FAQ.filter(f => f.chip).forEach(f => { const c = el('button', '', f.q); c.type = 'button'; c.addEventListener('click', () => { say(f.q, 'me'); answer(f); }); chips.appendChild(c); }); };
  domande(); RONDI.aggiorna.push(domande);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const q = input.value.trim(); if (!q) return;
    say(q, 'me'); input.value = '';
    const t = norm(q);
    let best = null, score = 0;
    FAQ.forEach(f => { const s = f.k.filter(k => t.includes(norm(k))).reduce((n, k) => n + 1 + k.length / 100, 0); if (s > score) { score = s; best = f; } });
    if (best) answer(best);
    else waButtons(say('Su questo non ho ancora la risposta, ma Alex e Graziella ti rispondono volentieri su WhatsApp:'), 'Ciao, vi scrivo dal sito del Terrazzo delle Rondini: ' + q);
  });

  let greeted = false;
  const open = o => {
    panel.hidden = !o; root.classList.toggle('open', o); hint.hidden = true;
    launch.setAttribute('aria-expanded', o);
    if (o && !greeted) { greeted = true; say('Ciao, sono Rondi, il tuo assistente! Se hai bisogno di qualche informazione chiedimi pure. Tocca una domanda qui sotto o scrivi la tua.'); }
    if (o && matchMedia('(min-width: 760px)').matches) input.focus();
  };
  launch.addEventListener('click', () => open(panel.hidden));
  close.addEventListener('click', () => { open(false); launch.focus(); });
  hide.addEventListener('click', () => { sessionStorage.setItem('rondi-off', '1'); root.remove(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) open(false); });
  setTimeout(() => { if (panel.hidden) hint.classList.add('show'); }, 2500);
  setTimeout(() => hint.classList.remove('show'), 9000);
})();

/* Foto: ingrandimento */
(function(){
  var links=[].slice.call(document.querySelectorAll('a.foto'));
  if(!links.length) return;
  var lb=document.createElement('div'); lb.className='lb'; lb.hidden=true;
  lb.innerHTML='<button class="x" type="button" aria-label="Chiudi">×</button><button class="pv" type="button" aria-label="Foto precedente">‹</button><img alt=""><button class="nx" type="button" aria-label="Foto successiva">›</button>';
  document.body.appendChild(lb);
  var img=lb.querySelector('img'), i=0, group=links;
  function show(n){ i=(n+group.length)%group.length; img.src=group[i].href; img.alt=group[i].querySelector('img').alt; }
  function close(){ lb.hidden=true; document.body.style.overflow=''; }
  links.forEach(function(a){ a.addEventListener('click',function(e){ e.preventDefault(); var g=a.closest('.pg,[data-gal]'); group=g?[].slice.call(g.querySelectorAll('a.foto')):[a]; show(group.indexOf(a)); lb.hidden=false; document.body.style.overflow='hidden'; }); });
  lb.querySelector('.x').addEventListener('click',close);
  lb.querySelector('.pv').addEventListener('click',function(e){e.stopPropagation();show(i-1);});
  lb.querySelector('.nx').addEventListener('click',function(e){e.stopPropagation();show(i+1);});
  lb.addEventListener('click',function(e){ if(e.target===lb) close(); });
  document.addEventListener('keydown',function(e){ if(lb.hidden) return; if(e.key==='Escape') close(); if(e.key==='ArrowLeft') show(i-1); if(e.key==='ArrowRight') show(i+1); });
})();

// Date vuote: mostra "Scegli la data" finché non ne viene scelta una (su iPhone il campo vuoto resta bianco)
(() => { const segna = i => i.closest('.data')?.classList.toggle('piena', !!i.value); document.querySelectorAll('.data input[type=date]').forEach(i => { segna(i); ['input', 'change', 'blur'].forEach(e => i.addEventListener(e, () => document.querySelectorAll('.data input[type=date]').forEach(segna))); }); })();
