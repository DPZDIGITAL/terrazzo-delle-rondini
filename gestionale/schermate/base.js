const $ = id => document.getElementById(id);
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const sel = (id, voci, val, extra = '') => `<select id="${id}" ${extra}>${voci.map(([v, t]) => `<option value="${e(v)}"${String(v) === String(val) ? ' selected' : ''}>${e(t)}</option>`).join('')}</select>`;
const campo = (id, nome, val, tipo = 'text', extra = '') => `<label class="c" for="${id}"><span>${nome}</span><input id="${id}" type="${tipo}" value="${e(val)}" ${extra}></label>`;
const TRATTI = {
  panoramica: '<rect x="3" y="3" width="8" height="10" rx="2"/><rect x="13" y="3" width="8" height="6" rx="2"/><rect x="3" y="15" width="8" height="6" rx="2"/><rect x="13" y="11" width="8" height="10" rx="2"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  prenotazioni: '<path d="M4 20V6M4 16h16v4M20 16v-3a3 3 0 0 0-3-3H4"/><circle cx="8" cy="8" r="0"/>',
  ospiti: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-4 3-6 6.500-6s5.900 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18.500 14.500c1.700.9 2.700 2.700 3 5.500"/>',
  messaggi: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  saluti: '<path d="M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>',
  fare: '<path d="m4 6 1.500 1.500L8 5M4 13l1.500 1.500L8 12M4 20l1.500 1.500L8 19M12 6.500h8M12 13.500h8M12 20.500h8"/>',
  conti: '<path d="M4 21V11M10 21V4M16 21v-7M21 21H3"/>',
  movimenti: '<path d="M7 20V5M3.500 8.500 7 5l3.500 3.500M17 4v15M13.500 15.500 17 19l3.500-3.500"/>',
  muse: '<path d="M12 3l2 6.500L20.500 12 14 14.500 12 21l-2-6.500L3.500 12 10 9.500z"/>',
  sito: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.500 6 3.500 9S15 18 12 21c-3-3-3.500-6-3.500-9S9 6 12 3"/>',
  attivita: '<path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/>',
  utenti: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.500 4-6.500 8-6.500s7.200 2 8 6.500"/>',
  impostazioni: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>',
  colore: '<path d="M12 3c4 4.500 6 7.500 6 10.500a6 6 0 0 1-12 0C6 10.500 8 7.500 12 3z"/>',
  altro: '<path d="M4 7h16M4 12h16M4 17h16"/>'
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${TRATTI[n]}</svg>`;
const SEZIONI = [['panoramica', 'Panoramica'], ['calendario', 'Calendario'], ['prenotazioni', 'Prenotazioni'], ['ospiti', 'Ospiti'], ['messaggi', 'Messaggi'], ['saluti', 'Saluti'], ['fare', 'Cose da fare'], ['movimenti', 'Guadagni e spese'], ['conti', 'Contabilità'], ['sito', 'Sito web'], ['muse', 'Muse'], ['attivita', 'Attività'], ['utenti', 'Utenti'], ['impostazioni', 'Impostazioni']];
const GENTE = () => PROVA ? ['Alex', 'Graziella'] : Archivio.gente();
const capo = () => PROVA || Archivio.utente()?.ruolo === 'amministratore';
const punto = c => c ? `<span class="can"><i style="background:${CANALI[c]?.col}"></i>${e(CANALI[c]?.nome)}</span>` : '';
const stato = b => { const s = situazione(b); return `<span class="stato s-${{ 'Da confermare': 'attesa', 'In casa': 'casa', Confermata: 'ok', Conclusa: 'fine', Annullata: 'no', Chiuso: 'fine' }[s]}">${s}</span>`; };
const cerca = id => S.pren.find(b => b.id === id);
const primo = b => b.nome.split(' ')[0];

// Stato delle schermate, non dei dati
const v = { mese: oggi().slice(0, 7), cal: innerWidth < 760 ? 'mese' : 'stanze', giorno: oggi(), filtro: 'prossime', canale: '', testo: '', conv: null, anno: +oggi().slice(0, 4), cm: '', chi: '', pag: 'home', disp: 'pc', modifica: false, tab: false };

