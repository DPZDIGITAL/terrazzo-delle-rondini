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
