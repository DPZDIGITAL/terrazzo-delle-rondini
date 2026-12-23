// Tema chiaro come il sito, scuro a scelta. Caricato per primo, così la pagina non lampeggia. La scelta vale per questo dispositivo.
const Tema = (() => {
  const CHIAVE = 'rondini-tema', radice = document.documentElement, notte = matchMedia('(prefers-color-scheme:dark)');
  let scelta = 'chiaro'; try { scelta = localStorage.getItem(CHIAVE) || scelta; } catch { /* memoria del browser spenta: resta chiaro */ }
  const scuro = () => scelta === 'scuro' || (scelta === 'auto' && notte.matches);
  function applica() { radice.dataset.theme = scuro() ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', scuro() ? '#111b1a' : '#ffffff'); }
  // Il nuovo tema si allarga a cerchio dal punto toccato
  function cambia(s, x = innerWidth / 2, y = 0, dopo = () => {}) {
    scelta = s; try { localStorage.setItem(CHIAVE, s); } catch { /* vale solo fino alla chiusura */ }
    const fa = () => { applica(); dopo(); };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches) return fa();
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(fa).ready.then(() => radice.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }), () => {});
  }
  notte.addEventListener('change', applica); applica();
  return { cambia, scelta: () => scelta, scuro };
})();
