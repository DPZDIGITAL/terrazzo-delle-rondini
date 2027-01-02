  // contacts: prefill from the home bar or room buttons, then send
  if ($('bf')) {
    const q = new URLSearchParams(location.search);
    const set = (id, v) => { if (!v) return; const el = $(id); if (el.tagName !== 'SELECT' || [...el.options].some(o => o.value === v)) el.value = v; };
    set('b-sol', q.get('s')); set('b-arr', q.get('arr')); set('b-par', q.get('par')); set('b-osp', q.get('osp'));
    if ($('b-arr').value) $('b-par').min = $('b-arr').value;
    // price per night for the chosen dates, solution and guests (no stay total, as Alex asked)
    const SEASON = m => (m === 7 || m === 8) ? 2 : (m === 6 || m === 9) ? 1 : 0;
    const SNAME = ['bassa stagione', 'media stagione', 'alta stagione'];
    const LIST = { 2: [50, 60, 75], 3: [70, 80, 95], 4: [85, 100, 115] }, LISTAPT = [90, 120, 160];
    const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    const nightly = (sol, g, k) => {
      // prices published by the owners, if any (contenuti.js)
      const P = window.SITO?.prezzi, ROOM = P ? { 2: P.c2, 3: P.c3, 4: P.c4 } : LIST, APT = P ? P.app : LISTAPT;
      if (/^Appartamento/.test(sol)) return g > 8 ? null : APT[k];
      if (/Nido/.test(sol)) return g > 4 ? null : ROOM[Math.max(2, g)][k];
      if (/Volo/.test(sol)) return g > 2 ? null : ROOM[2][k];
      return null;
    };
    const limit = sol => /^Appartamento/.test(sol) ? 8 : /Nido/.test(sol) ? 4 : /Volo/.test(sol) ? 2 : 8;
    const showPrice = () => {
      const box = $('b-price'), sol = $('b-sol').value, g = +$('b-osp').value, a = $('b-arr').value, b = $('b-par').value;
      box.classList.remove('warn'); $('b-pfield').value = '';
      if (!a || !b || b <= a) { box.hidden = true; return; }
      if (nightly(sol, g, 0) == null) {
        box.hidden = false; box.classList.add('warn');
        box.textContent = `Questa soluzione ospita al massimo ${limit(sol)} persone: scegliete un'altra soluzione o meno ospiti.`;
        return;
      }
      // one line per season touched by the stay, in date order
      const parts = []; let d = new Date(a + 'T12:00'); const end = new Date(b + 'T12:00');
      while (d < end) {
        const k = SEASON(d.getMonth() + 1), last = parts[parts.length - 1];
        if (!last || last.k !== k) parts.push({ k, from: new Date(d) });
        d.setDate(d.getDate() + 1);
      }
      box.hidden = false; box.textContent = '';
      const lines = parts.map((p, i) => `${nightly(sol, g, p.k)} € a notte` + (parts.length > 1 ? ` dal ${p.from.getDate()} ${MONTHS[p.from.getMonth()]}` : '') + ` (${SNAME[p.k]})`);
      lines.forEach((l, i) => { const row = document.createElement('div'); const m = l.match(/^(\d+ €)(.*)$/); const bb = document.createElement('b'); bb.textContent = m[1]; row.append(bb, m[2]); box.appendChild(row); });
      const note = document.createElement('small');
      note.textContent = 'Colazione non inclusa. Confermiamo noi disponibilità e prezzo.';
      box.appendChild(note);
      $('b-pfield').value = lines.join('; ');
    };
    ['b-sol', 'b-osp', 'b-arr', 'b-par'].forEach(id => $(id).addEventListener('change', showPrice));
    $('b-sol').dispatchEvent(new Event('change')); // prezzo e disponibilità per i dati arrivati dalla home
    const fmt = s => s ? new Date(s + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    $('bf').addEventListener('submit', async e => {
      e.preventDefault();
      for (const c of e.target.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=date]),textarea')) c.value = c.value.trim();
      if (!e.target.reportValidity()) return;
      if ($('b-par').value <= $('b-arr').value) { $('b-st').textContent = "La partenza deve essere dopo l'arrivo."; $('b-par').focus(); return; }
      // a readable summary first in the notification email, plus a WhatsApp link to answer the guest
      const nights = Math.round((new Date($('b-par').value + 'T12:00') - new Date($('b-arr').value + 'T12:00')) / 864e5);
      const kids = +$('b-bam').value;
      $('b-sum-field').value = `${$('b-nome').value} · ${$('b-sol').value} · dal ${fmt($('b-arr').value)} al ${fmt($('b-par').value)} (${nights} ${nights === 1 ? 'notte' : 'notti'}) · ${$('b-osp').value} ospiti${kids ? `, di cui ${kids} bambini` : ''} · ${$('b-pfield').value || 'prezzo da confermare'} · tel. ${$('b-tel').value}`;
      let digits = $('b-tel').value.replace(/\D/g, '');
      if (digits.startsWith('00')) digits = digits.slice(2);
      else if (digits.length === 10 && digits.startsWith('3')) digits = '39' + digits;
      $('b-wa-field').value = digits.length >= 9 ? `https://wa.me/${digits}` : '';
      const btn = $('b-send'); btn.disabled = true; $('b-st').textContent = 'Invio in corso...';
      try {
        const campi = Object.fromEntries(new FormData(e.target));
        // La richiesta va per email (Netlify) e nell'archivio: basta che ne arrivi una
        const [r, g] = await Promise.all([fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(e.target)).toString() }), fetch('/api/sito', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...campi, azione: 'richiesta' }), signal: AbortSignal.timeout(15000) })].map(p => p.catch(() => ({}))));
        if (!r.ok && !g.ok) throw new Error(r.status);
        $('b-sum').textContent = `${$('b-sol').value}, dal ${fmt($('b-arr').value)} al ${fmt($('b-par').value)}, ${$('b-osp').value} ospiti. Riceverete risposta a ${$('b-mail').value}.`;
        e.target.reset(); e.target.hidden = true; $('b-ok-box').hidden = false; $('b-ok-box').scrollIntoView({ block: 'center' });
      } catch {
        $('b-st').textContent = 'Invio non riuscito. Riprovate o scriveteci a ilterrazzodellerondini@gmail.com.';
      } finally { btn.disabled = false; }
    });
  }
