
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

