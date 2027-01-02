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

