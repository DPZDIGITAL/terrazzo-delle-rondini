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
