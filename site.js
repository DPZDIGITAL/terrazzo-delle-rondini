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
      paw: '<circle cx="14" cy="18" r="4"/><circle cx="24" cy="12" r="4"/><circle cx="34" cy="18" r="4"/><path d="M14 36c0-8 5-12 10-12s10 4 10 12c0 4-5 4-10 2-5 2-10 2-10-2z"/>'
    };
    const svg = k => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[k]}</svg>`;
    $('ag').innerHTML = [
      ['terr', 'Terrazzo panoramico'], ['sun', 'Sdraio per il sole'], ['park', 'Parcheggio privato'], ['bath', 'Due bagni'], ['kit', 'Sala cucina attrezzata'],
      ['sofa', 'Salottino con divano'], ['snow', 'Aria condizionata'], ['wifi', 'Wi-Fi gratuito'], ['paw', 'Animali ammessi'], ['beach', 'Mare a 10 minuti']
    ].map(([k, t]) => `<div>${svg(k)}${t}</div>`).join('');
  }

  // where: distances
  if ($('dl')) {
    $('dl').innerHTML = [
      ['Mare', 'Spiagge di Pedaso e Marina di Altidona', '8 km · 10 min'],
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
    const fmt = s => s ? new Date(s + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    $('bf').addEventListener('submit', async e => {
      e.preventDefault();
      if ($('b-par').value <= $('b-arr').value) { $('b-st').textContent = "La partenza deve essere dopo l'arrivo."; $('b-par').focus(); return; }
      const btn = $('b-send'); btn.disabled = true; $('b-st').textContent = 'Invio in corso...';
      try {
        const r = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(e.target)).toString() });
        if (!r.ok) throw new Error(r.status);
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
  const FAQ = [
    { q: 'Quanto dista il mare?', k: ['mare', 'spiaggia', 'pedaso', 'porto san giorgio', 'distan', 'lontan'], a: 'Il mare è a circa 10 minuti in auto (8 km): le spiagge di Pedaso e Marina di Altidona. Porto San Giorgio è a circa 16 minuti.', link: ['Dove ci troviamo', 'dove-siamo.html'] },
    { q: 'Quante persone ospitate?', k: ['person', 'ospit', 'quanti', 'gruppo', 'famiglia', 'letti', 'posti'], a: "L'appartamento ospita fino a 8 persone. Nel B&B la Stanza Nido è per massimo 4 persone e la Stanza Volo per 2.", link: ["Vedi l'appartamento", 'appartamento.html'] },
    { q: "C'è il parcheggio?", k: ['parchegg', 'auto', 'macchina', 'posteggio'], a: 'Sì, la casa ha un parcheggio privato per gli ospiti.' },
    { q: 'Quanto costa?', k: ['prezz', 'cost', 'tariff', 'quanto', 'euro', 'notte'], a: 'Il prezzo dipende da date, numero di ospiti e soluzione scelta. Mandaci una richiesta e ti rispondiamo con il preventivo.', link: ['Richiedi disponibilità', 'contatti.html#prenota'], wa: true },
    { q: 'Siete aperti in inverno?', k: ['invern', 'apert', 'period', 'stagion', 'natale', 'autunno', 'chius'], a: "Lavoriamo soprattutto d'estate, ma fuori stagione la casa resta aperta su richiesta. Scrivici le tue date!", wa: true },
    { q: 'Come si prenota?', k: ['prenot', 'disponib', 'libero', 'date'], a: 'Puoi compilare il modulo di prenotazione: ti rispondiamo noi per confermare. Oppure scrivici su WhatsApp.', link: ['Vai al modulo', 'contatti.html#prenota'], wa: true },
    { q: "C'è l'aria condizionata?", k: ['aria', 'condizion', 'caldo', 'clima'], a: "Sì, c'è l'aria condizionata nelle stanze e nella sala cucina." },
    { q: 'Si può cucinare?', k: ['cucin', 'frigo', 'mangiare', 'fornell'], a: "Sì, la sala cucina ha tavolo, frigorifero, cucina con fornelli e tutti gli utensili. Sul terrazzo ci sono tavolini per mangiare all'aperto." },
    { q: 'Come si arriva?', k: ['arriv', 'autostrad', 'a14', 'casello', 'treno', 'stazion', 'aeroport', 'indirizzo', 'dove'], a: "Siamo in Via Madonna Manù 51 a Lapedona (FM). Il casello A14 di Pedaso e la stazione sono a circa 12 minuti, l'aeroporto di Ancona a circa un'ora.", link: ['Apri su Google Maps', 'https://www.google.com/maps/search/?api=1&query=Via+Madonna+Man%C3%B9+51+Lapedona+FM'] },
  ];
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
  FAQ.forEach(f => { const c = el('button', '', f.q); c.type = 'button'; c.addEventListener('click', () => { say(f.q, 'me'); answer(f); }); chips.appendChild(c); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const q = input.value.trim(); if (!q) return;
    say(q, 'me'); input.value = '';
    const t = q.toLowerCase();
    let best = null, score = 0;
    FAQ.forEach(f => { const s = f.k.filter(k => t.includes(k)).length; if (s > score) { score = s; best = f; } });
    if (best) answer(best);
    else waButtons(say('Questa non la so, ma Alex e Graziella ti rispondono volentieri su WhatsApp:'), 'Ciao, vi scrivo dal sito del Terrazzo delle Rondini: ' + q);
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
