/* ---------- Animazioni ---------- */
const FERMO = matchMedia('(prefers-reduced-motion:reduce)').matches;
// I numeri grandi salgono da zero quando si apre una sezione
function conta() {
  if (FERMO) return;
  V.querySelectorAll('[data-conta]').forEach(el => {
    const fine = el.textContent, n = parseInt(fine.replace(/\D/g, ''), 10), t0 = performance.now(); if (!n || fine.includes('-')) return;
    const passo = t => { if (!el.isConnected) return; const k = Math.min(1, (t - t0) / 900); el.textContent = k === 1 ? fine : fine.includes('€') ? (fine[0] === '−' ? '− ' : '') + euro(n * (1 - (1 - k) ** 3)) : fine.includes('%') ? Math.round(n * k) + '%' : Math.round(n * k); if (k < 1) requestAnimationFrame(passo); }; requestAnimationFrame(passo);
  });
}
// Una rondine parte dal punto toccato e vola via: conferma visiva di un'azione riuscita
let tocco = { x: innerWidth / 2, y: innerHeight / 2 };
document.addEventListener('pointerdown', ev => tocco = { x: ev.clientX, y: ev.clientY }, true);
function vola() {
  if (FERMO) return; const u = document.createElement('div'); u.className = 'vola'; u.setAttribute('aria-hidden', 'true'); u.innerHTML = '<img src="img/rondine-up.png" alt=""><img src="img/rondine-mid.png" alt=""><img src="img/rondine-down.png" alt="">'; document.body.append(u);
  const { x, y } = tocco, k = innerWidth - x < 200 ? -1 : 1, m = (a, b, s, g, o) => ({ transform: `translate(${a}px,${b}px) scale(${s * k},${s}) rotate(${g}deg)`, opacity: o });
  u.animate([m(x - 45, y - 40, .4, 0, 0), m(x - 45 + k * 60, y - 110, .8, -8, 1), m(x - 45 + k * 170, y - 170, 1, 6, 1), m(x - 45 + k * 420, y - 430, .7, -14, 0)], { duration: 1700, easing: 'cubic-bezier(.4,.1,.5,1)' }).onfinish = () => u.remove();
}

// Una manciata di petali quando si finisce qualcosa
function scintille() {
  if (FERMO) return;
  for (let i = 0; i < 16; i++) {
    const p = document.createElement('i'), a = i / 16 * Math.PI * 2, d = 46 + (i * 37) % 46; p.className = 'petalo'; p.style.background = ['var(--c-sito)', 'var(--c-booking)', 'var(--c-airbnb)', 'var(--c-tel)'][i % 4]; document.body.append(p);
    p.animate([{ transform: `translate(${tocco.x}px,${tocco.y}px) scale(.2)`, opacity: 1 }, { transform: `translate(${tocco.x + Math.cos(a) * d}px,${tocco.y + Math.sin(a) * d - 20}px) rotate(${i * 50}deg) scale(1)`, opacity: 1, offset: .55 }, { transform: `translate(${tocco.x + Math.cos(a) * d * 1.2}px,${tocco.y + Math.sin(a) * d + 50}px) rotate(${i * 90}deg) scale(.5)`, opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => p.remove();
  }
}
// I riquadri sotto la piega compaiono quando ci si arriva scorrendo, non tutti all'apertura
const arrivi = 'IntersectionObserver' in window && new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { arrivi.unobserve(x.target); x.target.classList.replace('attesa', 'arriva'); } }), { rootMargin: '0px 0px -40px' });
function svela() { if (FERMO || !arrivi) return; arrivi.disconnect(); V.querySelectorAll('.w').forEach(w => { if (w.getBoundingClientRect().top > innerHeight) { w.classList.add('attesa'); arrivi.observe(w); } }); }
// Con il mouse i widget si inclinano appena verso il puntatore
if (!FERMO && matchMedia('(hover:hover)').matches) V.addEventListener('pointermove', ev => { const w = ev.target.closest('.griglia>.w:not(.cartolina)'); if (!w || v.modifica) return; const r = w.getBoundingClientRect(); w.style.setProperty('--ry', `${((ev.clientX - r.left) / r.width - .5) * 3}deg`); w.style.setProperty('--rx', `${(.5 - (ev.clientY - r.top) / r.height) * 3}deg`); });
$('tema').onclick = () => { const r = $('tema').getBoundingClientRect(); Tema.cambia(Tema.scuro() ? 'chiaro' : 'scuro', r.left + 22, r.top + 22, () => { if (dove === 'impostazioni') disegna(); }); };

