// Testi, prezzi, contatti e foto pubblicati dal gestionale. Le pagine restano complete anche senza: qui si cambia solo quello che è stato pubblicato.
// L'ultima versione vista resta nel browser, così al giro dopo la pagina nasce già aggiornata.
(() => {
  const CHIAVE = 'sito-pubblicato', $ = q => document.querySelector(q), cifre = t => '39' + t.replace(/\D/g, '').replace(/^(00)?39(?=\d{9})/, '');
  // Come sono scritti oggi nelle pagine: si cercano questi per sostituirli
  const ora = { tel1: '392 358 4154', tel2: '347 591 0138', email: 'ilterrazzodellerondini@gmail.com', cin: 'IT109009C1W5B3SFXL' };
  const scrivi = (q, t) => { const x = $(q); if (x && t) x.textContent = t; };
  let cambi = [];
  const aggiorna = t => cambi.reduce((r, [a, b]) => r.split(a).join(b), t);
  function contatti(c) {
    cambi = []; for (const k in ora) { const nuovo = (c[k] || '').trim(); if (!nuovo || nuovo === ora[k] || /da inserire/i.test(nuovo)) continue; if (k === 'cin') cambi.push([`CIN: ${ora.cin}`, `CIN: ${nuovo}`]); else { cambi.push([ora[k], nuovo]); if (k !== 'email') cambi.push([cifre(ora[k]), cifre(nuovo)]); } ora[k] = nuovo; }
    if (!cambi.length) return;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, n => /^(SCRIPT|STYLE)$/.test(n.parentNode.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT); while (w.nextNode()) { const t = aggiorna(w.currentNode.data); if (t !== w.currentNode.data) w.currentNode.data = t; }
    for (const a of document.querySelectorAll('a[href^="tel:"],a[href^="mailto:"],a[href*="wa.me/"]')) { const h = a.getAttribute('href'), t = aggiorna(h); if (t !== h) { a.setAttribute('href', t); if (h.startsWith('mailto:')) a.textContent = c.email; } }
  }
  const foto = (k, f, img, link) => { if (!f || !img) return; const u = `/api/gestionale?foto=${k}&v=${f}`; if (img.getAttribute('src') === u) return; img.src = u; if (link) link.href = u; };
  function rondi() {
    const r = window.RONDI, s = window.SITO; if (!r || !s) return; r.base ??= r.FAQ.map(f => ({ ...f })); let l = r.base.map(f => ({ ...f }));
    if (s.rondi) { const costo = l.find(f => f.q === 'Quanto costa?'), nuove = s.rondi.filter(x => x.q.trim() && x.a.trim() && x.q !== costo?.q); l = nuove.map(x => { const f = l.find(y => y.q === x.q); return f ? { ...f, a: x.a } : { q: x.q, a: x.a, chip: 1, k: x.q.toLowerCase().split(/[^\p{L}\d]+/u).filter(p => p.length > 4) }; }); if (costo) l.push(costo); }
    if (s.prezzi) { const p = s.prezzi, f = l.find(x => x.q === 'Quanto costa?'); if (f) f.a = `Prezzi a notte. Camera per 2: ${p.c2[0]} € in bassa stagione, ${p.c2[1]} € in media, ${p.c2[2]} € in alta. Camera per 3 (Stanza Nido): ${p.c3[0]}, ${p.c3[1]} o ${p.c3[2]} €. Camera per 4 (Stanza Nido): ${p.c4[0]}, ${p.c4[1]} o ${p.c4[2]} €. Appartamento intero: ${p.app[0]}, ${p.app[1]} o ${p.app[2]} €. Bassa stagione da ottobre a maggio, media giugno e settembre, alta luglio e agosto. Colazione non inclusa.`; }
    const prima = { tel1: '392 358 4154', tel2: '347 591 0138', email: 'ilterrazzodellerondini@gmail.com' };
    for (const f of l) for (const k in prima) f.a = f.a.split(prima[k]).join(ora[k]);
    r.FAQ.splice(0, r.FAQ.length, ...l); r.WA[0][1] = cifre(ora.tel1); r.WA[1][1] = cifre(ora.tel2); r.aggiorna.forEach(f => f());
  }
  function applica(s) {
    window.SITO = s; const pagina = location.pathname.match(/(appartamento|bnb|contatti)(\.html)?$/)?.[1] ?? ($('header.hero') ? 'home' : ''), p = s.prezzi;
    if (s.home && pagina === 'home') { scrivi('header.hero h1', s.home.titolo); scrivi('header.hero p', s.home.testo); foto('home', s.home.foto, $('header.hero img.photo')); }
    if (s.app && pagina === 'appartamento') { scrivi('header.phead h1', s.app.titolo); scrivi('header.phead h1 + p', s.app.testo); const a = $('.pg a:is(.ph, .foto)'); foto('app', s.app.foto, a?.querySelector('img'), a); }
    if (pagina === 'bnb') for (const k of ['nido', 'volo']) if (s[k]) { scrivi(`#${k} h2`, s[k].titolo); scrivi(`#${k} h2 + p`, s[k].testo); const a = $(`#${k} a:is(.ph, .foto).big`); foto(k, s[k].foto, a?.querySelector('img'), a); }
    if (s.contatti) { if (pagina === 'contatti') { scrivi('header.phead h1', s.contatti.titolo); scrivi('header.phead h1 + p', s.contatti.testo); } contatti(s.contatti); }
    if (p) {
      const righe = pagina === 'appartamento' ? ['app'] : pagina === 'bnb' ? ['c2', 'c3', 'c4'] : []; document.querySelectorAll('#prezzi tbody tr').forEach((r, i) => { if (righe[i]) r.querySelectorAll('td').forEach((c, j) => c.textContent = `${p[righe[i]][j]} €`); });
      if (pagina === 'home') document.querySelectorAll('#camere .price').forEach((x, i) => { x.firstChild.data = `da ${p[i ? 'c2' : 'app'][0]} € `; });
      document.getElementById('b-sol')?.dispatchEvent(new Event('change'));
    }
    rondi();
  }
  window.rondiPronta = rondi;
  let visto = null; try { visto = localStorage.getItem(CHIAVE); if (visto) applica(JSON.parse(visto)); } catch { visto = null; }
  fetch('/api/gestionale?sito=1', { credentials: 'omit' }).then(r => r.ok ? r.text() : Promise.reject()).then(t => { const s = JSON.parse(t); if (t === visto || !s || typeof s !== 'object') return; applica(s); try { localStorage.setItem(CHIAVE, t); } catch { /* memoria spenta */ } }).catch(() => { /* il sito resta com'è */ });
})();
