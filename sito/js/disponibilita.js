  // Disponibilità in tempo reale: il gestionale dice solo quali giorni sono occupati, senza altri dati
  const SOL = { app: 'Appartamento', nido: 'B&B, Stanza Nido (quadrupla)', volo: 'B&B, Stanza Volo (matrimoniale)' };
  const NOME = { app: "l'appartamento", nido: 'la Stanza Nido', volo: 'la Stanza Volo' };
  const chiave = v => /^Appartamento/.test(v) ? 'app' : /Nido/.test(v) ? 'nido' : /Volo/.test(v) ? 'volo' : null;
  let occupato = null;
  const carica = () => occupato ??= fetch('/api/sito?occupato=1', { credentials: 'omit', signal: AbortSignal.timeout(7000) })
    .then(r => r.ok ? r.json() : Promise.reject()).then(o => o && typeof o === 'object' ? o : Promise.reject()).catch(() => null);
  // al = giorno di partenza, escluso
  const libero = (o, k, a, b) => !(o[k] || []).some(([x, y]) => x < b && a < y);
  const piu = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const breve = s => new Date(s + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
  const dal = s => { const t = breve(s); return /^(1|8|11) /.test(t) ? `dall'${t}` : `dal ${t}`; };
  const OSPITI = { app: 8, nido: 4, volo: 2 };
  // box = dove scrivere; sol, arr, par, osp = id dei campi; invio = pulsante da fermare se le date sono prese
  const controllo = (box, sol, arr, par, osp, invio) => {
    if (!$(box)) return;
    let giro = 0;
    const scegli = (k, a, b) => { $(sol).value = SOL[k]; if (a) { $(arr).value = a; $(par).min = a; $(par).value = b; } [sol, arr, par].forEach(id => $(id).dispatchEvent(new Event('change', { bubbles: true }))); };
    const bottone = (testo, fa) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'alt'; x.textContent = testo; x.addEventListener('click', fa); return x; };
    const aggiorna = async () => {
      const el = $(box), k = chiave($(sol).value), a = $(arr).value, b = $(par).value, n = +($(osp)?.value || 1), mio = ++giro;
      el.className = el.className.replace(/\s*(ok|no|forse)\b/g, ''); if (invio) $(invio).disabled = false;
      if (!k || !a || !b || b <= a) { el.hidden = true; return; }
      el.hidden = false; el.textContent = 'Controllo le date…';
      const o = await carica(); if (mio !== giro) return;
      el.textContent = '';
      if (!o) { el.classList.add('forse'); el.textContent = 'Non riesco a controllare le date adesso: inviate pure la richiesta, vi confermiamo noi la disponibilità.'; return; }
      if (libero(o, k, a, b)) { el.classList.add('ok'); el.textContent = `Libero: ${NOME[k]} è disponibile ${dal(a)} al ${breve(b)}. Inviate la richiesta e ve la confermiamo noi.`; return; }
      el.classList.add('no'); if (invio) $(invio).disabled = true;
      el.append(`Queste date non sono libere per ${NOME[k]}.`);
      const altre = Object.keys(SOL).filter(j => j !== k && OSPITI[j] >= n && libero(o, j, a, b));
      const notti = Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
      let prossime = null;
      for (let i = 1; i <= 90 && !prossime; i++) for (const s of [i, -i]) { const x = piu(a, s); if (x >= today && libero(o, k, x, piu(x, notti))) { prossime = x; break; } }
      const scelte = document.createElement('span'); scelte.className = 'alts';
      altre.forEach(j => scelte.append(bottone(`${SOL[j].replace(/^B&B, | \(.*\)$/g, '')}: libera`, () => scegli(j))));
      if (prossime) scelte.append(bottone(`Stesse notti ${dal(prossime)} al ${breve(piu(prossime, notti))}`, () => scegli(k, prossime, piu(prossime, notti))));
      if (scelte.childElementCount) { el.append(' Potete scegliere:'); el.append(scelte); }
      else el.append(' Scriveteci su WhatsApp e cerchiamo insieme un\'altra soluzione.');
    };
    [sol, arr, par, osp].forEach(id => $(id)?.addEventListener('change', aggiorna));
    aggiorna();
  };
  controllo('f-disp', 'cam', 'arr', 'par', 'osp', null);
  controllo('b-disp', 'b-sol', 'b-arr', 'b-par', 'b-osp', 'b-send');
  // dalla home si va avanti solo con date libere o non controllabili
  $('f')?.addEventListener('submit', e => { if ($('f-disp')?.classList.contains('no')) { e.preventDefault(); $('f-disp').scrollIntoView({ block: 'center' }); } });

