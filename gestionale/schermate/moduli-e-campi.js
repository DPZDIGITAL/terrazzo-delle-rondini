// Le azioni su una voce che l'altra persona ha appena eliminato non fanno nulla
const DIPENDE = { apri: 'pren', wa: 'pren', email: 'pren', 'em-l': 'pren', 'em-invia': 'pren', 'sa-fatto': 'pren', 'sa-copia': 'pren', arrivo: 'pren', 'wa-m': 'pren', 'wa-l': 'pren', 'wa-arrivo': 'pren', 'ar-file': 'pren', 'ar-fatto': 'pren', modifica: 'pren', conferma: 'pren', annulla: 'pren', saldo: 'pren', schedina: 'pren', fatto: 'fare', cosa: 'fare' };
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'), k = DIPENDE[b?.dataset.a]; if (k && !S[k].some(x => x.id === b.dataset.id)) { chiudiF(); disegna(); avviso('Questa voce non c\'è più'); } else if (b && AZIONI[b.dataset.a]) AZIONI[b.dataset.a](b.dataset); else if (ev.target === $('finestra')) chiudiF(); });
document.addEventListener('input', ev => { const t = ev.target; if (t.id === 'wa-t') aggiornaWa(); if (t.closest('#sp')) contoVoci(t); if (/^em-(ogg|testo|imp)$/.test(t.id)) aspetto(); if (t.dataset.sal) { S.imp.saluti = { ...S.imp.saluti, [t.dataset.sal]: t.value }; if (t.dataset.sal !== 'link' || !t.value || /^https:\/\/\S+\.\S/.test(t.value)) salva(); } });
document.addEventListener('change', ev => { const t = ev.target; if (t.id === 'em-tipo') finestraEmail(cerca(t.dataset.id), t.value, lett.l); if (t.id === 'sa-auto') salutiAuto(t); });
document.addEventListener('click', ev => { const t = ev.target.closest('.voce-r .tondo, #wa-vai, .sa-wa'); if (!t) return; if (t.matches('.tondo')) { t.closest('.voce-r').remove(); contoVoci(); } else segna(t.dataset.id, 'whatsapp', t.dataset.t, t.dataset.n, t.id ? $('wa-t').value : Email.saluti(cerca(t.dataset.id), Email.lingua(cerca(t.dataset.id)), S.imp.saluti)); });
document.addEventListener('submit', ev => {
  ev.preventDefault(); const f = ev.target.id;
  if (f === 'agg') muta('Aggiunta', () => S.fare.push({ id: nid(), testo: $('t-testo').value.trim(), quando: $('t-quando').value, chi: $('t-chi').value, fatto: false }));
  if (f === 'sp') { const { id, che } = ev.target.dataset, r = contoVoci(null, true); if (r.male) return; const x = { id: id || nid(), desc: $('p-desc').value.trim(), voci: r.voci, importo: r.totale, data: $('p-data').value, cat: $('p-cat').value }; chiudiF(); muta(che === 'spese' ? 'Spesa salvata' : 'Guadagno salvato', () => { const i = S[che].findIndex(y => y.id === id); if (i < 0) S[che].push(x); else S[che][i] = x; }); }
  if (f === 'co') { const c = S.fare.find(y => y.id === ev.target.dataset.id), x = { testo: $('co-testo').value.trim(), quando: $('co-quando').value, chi: $('co-chi').value }; chiudiF(); if (c) muta('Salvato', () => Object.assign(S.fare.find(y => y.id === c.id), x)); }
  if (f === 'os') { const n = ev.target.dataset.n, x = { nome: $('os-nome').value.trim(), tel: $('os-tel').value, email: $('os-email').value, paese: $('os-paese').value }; chiudiF(); muta('Ospite aggiornato', () => S.pren.forEach(b => { if (b.nome === n && b.stato !== 'chiuso') Object.assign(b, x); })); }
  if (f === 'ca') {
    const id = ev.target.dataset.id, nome = $('ca-nome').value.trim(), link = $('ca-link').value.trim(), gestione = $('ca-gest').value.trim(), col = ev.target.querySelector('[name=ca-col]:checked').value, es = $('r-esito'), no = t => { es.className = 'allarme'; es.textContent = t; };
    if ([link, gestione].some(l => l && !/^https:\/\//.test(l))) return no('I link devono iniziare con https://'); if (S.imp.canali.some(c => c.id !== id && c.nome.toLowerCase() === nome.toLowerCase())) return no('C\'è già un canale con questo nome.');
    let nuovo = id; if (!id) { const base = nome.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^\d+/, '').slice(0, 14).padEnd(3, 'x'), presi = new Set([...S.imp.canali.map(c => c.id), ...Object.keys(CANALI), 'agenda']); nuovo = base; for (let i = 2; presi.has(nuovo); i++) nuovo = base + i; }
    const comm = Math.min(50, Math.max(0, +$('ca-comm').value || 0)); chiudiF(); muta(id ? 'Canale salvato' : `${nome} aggiunto`, () => { const c = S.imp.canali.find(x => x.id === id), x = { nome, col, link, gestione }; if (c) Object.assign(c, x); else S.imp.canali.push({ id: nuovo, spento: false, ...x }); S.imp.comm = { ...S.imp.comm, [nuovo]: comm }; });
  }
  if (f === 'ka') { const id = ev.target.dataset.id; remoto({ azione: 'calendario-salva', id, canale: $('ka-can').value, sol: $('ka-sol').value, url: $('ka-url').value.trim() }, r => dopoCal(r, r.id)); }
  if (f === 'dn') {
    const file = $('dn-file').files[0], es = $('r-esito'); if (senzaServer()) return; if (!file) { es.className = 'allarme'; es.textContent = 'Scegli un file.'; return; } es.className = ''; es.textContent = 'Preparo il file…'; const x = { azione: 'documento-nuovo', nome: $('dn-nome').value.trim(), tipo: $('dn-tipo').value, scade: $('dn-scade').value };
    pacco(file).then(b => { if (b.length > 4194304) throw new Error('Il file è troppo grande: al massimo 4 MB.'); return remoto({ ...x, file: inBase64(b) }, () => { chiudiF(); avviso('Documento caricato'); scintille(); }); }).catch(err => { es.className = 'allarme'; es.textContent = /troppo/.test(err.message) ? err.message : 'Questo file non si apre: prova con un PDF o un JPG.'; });
  }
  if (f === 'un') { const nome = $('u-nome').value.trim(); utente({ azione: 'persona-nuova', nome, email: $('u-email').value, ruolo: $('u-ruolo').value }, r => linkPronto(nome, r)); }
  if (f === 'um') { const p = persone.find(x => x.id === ev.target.dataset.id); utente({ azione: 'persona-cambia', id: p.id, nome: $('u-nome').value, ruolo: $('u-ruolo')?.value ?? p.ruolo, attiva: p.attiva }, () => { chiudiF(); avviso('Salvato'); }); }
  if (f === 'cp') {
    const p = $('cp-1').value, es = $('cp-esito'); if (p !== $('cp-2').value) { es.textContent = 'Le due password sono diverse.'; return; }
    Archivio.chiedi({ azione: 'password', attuale: $('cp-0').value, nuova: p }).then(() => { chiudiF(); avviso('Password cambiata'); }, err => { if ($('cp-esito')) $('cp-esito').textContent = err.message; });
  }
  if (f === 'chiu') {
    const dal = $('k-dal').value, al = $('k-al').value, k = $('k-sol').value, c = al > dal ? conflitti(k, dal, al) : [];
    if (al <= dal || c.length) { $('k-esito').hidden = false; $('k-esito').textContent = c.length ? `C'è già ${c[0].nome}, ${breve(c[0].dal)} – ${breve(c[0].al)}.` : 'La seconda data deve essere dopo la prima.'; return; }
    const nome = $('k-nome').value.trim(); chiudiF(); muta('Date chiuse', () => S.pren.push({ id: nid(), nome, sol: k, dal, al, stato: 'chiuso', canale: '', ospiti: 0, bambini: 0, totale: 0, pagato: 0, tel: '', email: '', paese: '', note: '' }));
  }
  if (f === 'mod') {
    const id = ev.target.dataset.id, x = { nome: $('m-nome').value.trim(), canale: $('m-canale').value, tel: $('m-tel').value, email: $('m-email').value, paese: $('m-paese').value, sol: $('m-sol').value, dal: $('m-dal').value, al: $('m-al').value, ospiti: +$('m-osp').value, bambini: +$('m-bam').value, totale: +$('m-tot').value, pagato: +$('m-pag').value, stato: $('m-stato').value, note: $('m-note').value };
    const prima = { ...cerca(id) }; chiudiF(); muta(id ? 'Prenotazione aggiornata' : 'Prenotazione salvata', () => { let b = cerca(id), fatte = [];
      if (b) { fatte = S.fare.filter(y => y.pren === id && y.fatto).map(y => y.testo); Object.assign(b, x); S.fare = S.fare.filter(y => y.pren !== id); } else S.pren.push(b = { id: nid(), schedina: false, ...x });
      if (b.stato === 'confermata') { faccende(b); S.fare.forEach(y => { if (y.pren === b.id && fatte.includes(y.testo)) y.fatto = true; }); } });
    if (x.stato === 'confermata' && prima.stato === 'richiesta') proponi(id, 'conferma'); else if (x.stato === 'confermata' && prima.stato === 'confermata' && ['sol', 'dal', 'al', 'ospiti'].some(k => prima[k] !== x[k])) proponi(id, 'modifica');
  }
  if (f === 'rondi-form') { const t = $('rondi-testo').value.trim(); if (t) { $('rondi-testo').value = ''; chiedi(t); } }
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'cerca') { v.testo = t.value.trim(); if (!['#prenotazioni', '#ospiti'].includes(location.hash)) location.hash = 'prenotazioni'; else disegna(); }
  if (/^q-/.test(t.id)) esitoLibero();
  if (t.id === 'm-tot') manuale = true; else if (/^m-(sol|dal|al|osp|stato)$/.test(t.id)) { if (/sol|dal|al|osp/.test(t.id) && t.id !== 'm-stato') manuale = false; verifica(); }
  if (t.dataset.s) { const k = t.dataset.s.split('.'), u = k.pop(); k.reduce((o, x) => o[x], S.sito)[u] = t.type === 'number' ? +t.value : t.value; salva(); $('ante').innerHTML = anteprima(); $('barrasito').innerHTML = barraSito(); }
  if (t.dataset.i && t.matches('input,textarea')) { S.imp.attivita[t.dataset.i] = t.value; salva(); $('barrainfo').innerHTML = barraInfo(); }
  if (t.dataset.al) { const [i, k] = t.dataset.al.split('.'); S.imp.attivita.altro[i][k] = t.value; salva(); }
});
document.addEventListener('change', async ev => {
  const t = ev.target;
  if ('muse' in t.dataset) remoto(permessiMuse({ modo: document.querySelector('[name=mu-modo]:checked').value, documenti: $('mu-doc').checked }), () => avviso('Permessi di Muse salvati'));
  if (t.id === 'ka-can') $('ka-aiuto').innerHTML = aiuto(t.value);
  if (t.id === 'dn-file' && t.files[0] && !$('dn-nome').value) $('dn-nome').value = t.files[0].name.replace(/\.\w+$/, '').slice(0, 120);
  if (t.id === 'f-canale') { v.canale = t.value; disegna(); } if (t.id === 'c-anno') { v.anno = +t.value; disegna(); } if (t.id === 'c-mese') { v.cm = t.value; disegna(); }
  if (t.id === 's-foto' && t.files[0]) try {
    const im = await createImageBitmap(t.files[0]), k = Math.min(1, 1000 / im.width), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    muta('Foto inserita nell\'anteprima', () => S.sito[v.pag].foto = c.toDataURL('image/jpeg', .75));
  } catch { avviso('Questa foto non si apre: prova con un JPG'); }
});
let preso; const V = $('vista');
V.addEventListener('dragstart', ev => { preso = ev.target.closest?.('[data-w]')?.dataset.w; });
V.addEventListener('dragover', ev => { if (preso) ev.preventDefault(); });
V.addEventListener('drop', ev => { const a = ev.target.closest('section[data-w]')?.dataset.w; if (!preso || !a || a === preso) return; ev.preventDefault(); const l = S.widget, i = l.findIndex(x => x.id === preso), [x] = l.splice(i, 1); let j = l.findIndex(y => y.id === a); if (j >= i) j++; l.splice(j, 0, x); preso = null; salva(); disegna(); });

