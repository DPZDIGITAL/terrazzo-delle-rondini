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
  b.innerHTML = '<svg viewBox="0 0 64 48"><g fill="currentColor">' +
    '<path class="wing" d="M49 23 C45 13 33 5 15 1 C25 8 32 15 37 23 Z"/>' +
    '<path class="wing lo" d="M49 25 C45 35 33 43 15 47 C25 40 32 33 37 25 Z"/>' +
    '<path d="M3 13 L22 22 C30 20.5 44 20.5 52 21.5 C56 22 59 23 61 24 C59 25 56 26 52 26.5 C44 27.5 30 27.5 22 26 L3 35 L14 24 Z"/></g></svg>';
  document.body.appendChild(b);

  let x = 0, y = 0, ang = 0, lastY = scrollY, vel = 0, idle = 0;
  const target = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const p = Math.min(1, Math.max(0, scrollY / max));
    if (innerWidth < 760) {
      // phone: small, in the thin right margin beside the cards, clear of the text
      return { tx: innerWidth - 33 + 3 * Math.sin(p * Math.PI * 9), ty: 100 + p * (innerHeight - 170) };
    }
    const wide = innerWidth >= 1100, bw = wide ? 70 : 44;
    // stay in the empty margin to the right of the text column
    const gutter = Math.max(bw + 12, (innerWidth - 1200) / 2 + 40);
    const left = innerWidth - gutter + 6, span = Math.max(0, gutter - bw - 18);
    return { tx: left + span * (.5 + .5 * Math.sin(p * Math.PI * 7)), ty: 96 + p * (innerHeight - 170) };
  };
  ({ tx: x, ty: y } = target());
  const tick = () => {
    const { tx, ty } = target();
    const dy = scrollY - lastY; lastY = scrollY;
    vel += (dy - vel) * .15;
    idle = Math.abs(dy) < .5 ? idle + 1 : 0;
    const t = performance.now() / 1000;
    x += (tx - x) * .08;
    y += (ty + (idle > 30 ? Math.sin(t * 1.6) * 6 : 0) - y) * .08;
    // nose down when scrolling down, up when scrolling up
    ang += (Math.max(-40, Math.min(40, vel * 2.2)) - ang) * .1;
    b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${ang.toFixed(1)}deg)`;
    b.classList.toggle('glide', idle > 30);
    requestAnimationFrame(tick);
  };
  if (!reduce) { setTimeout(() => b.classList.add('on'), 600); requestAnimationFrame(tick); }
}
