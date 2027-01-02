/* ---------- Menu a tendina ---------- */
const tendina = on => { $('tendina').classList.toggle('aperta', on); $('tendina').inert = !on; $('velo').classList.toggle('aperto', on); document.documentElement.classList.toggle('fermo', on && innerWidth <= 640); $('menu-apri').setAttribute('aria-expanded', on); };
$('menu-apri').onclick = () => tendina($('menu-apri').getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', ev => { if (!ev.target.closest('.menuw') || ev.target.closest('#menu a')) tendina(false); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('tendina').classList.contains('aperta')) { tendina(false); $('menu-apri').focus(); } });

