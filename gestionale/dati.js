// Dati e regole del gestionale: prezzi, disponibilità, conti. Nessun disegno qui.
// I canali si creano e si cambiano dalle impostazioni; qui ci sono quelli di partenza. CANALI è l'indice di quelli da mostrare, rifatto a ogni disegno.
const TINTE = { verde: ['Verde', '--c-sito'], menta: ['Menta', '--c-booking'], corallo: ['Corallo', '--c-airbnb'], oro: ['Oro', '--c-tel'], blu: ['Blu', '--c-blu'], viola: ['Viola', '--c-viola'], arancio: ['Arancio', '--c-arancio'], vino: ['Vino', '--c-vino'], grigio: ['Grigio', '--c-grigio'], notte: ['Notte', '--c-notte'] };
const canaliBase = () => [['sito', 'Sito web', 'verde'], ['booking', 'Booking', 'menta'], ['airbnb', 'Airbnb', 'corallo'], ['telefono', 'Telefono', 'oro']].map(([id, nome, col]) => ({ id, nome, col, link: '', gestione: '', spento: false }));
const CANALI = {};
function indicizza() {
  for (const k in CANALI) delete CANALI[k]; const usati = new Set(S.pren.map(b => b.canale)); usati.delete('');
  for (const c of S.imp.canali) if (!c.spento || usati.has(c.id)) CANALI[c.id] = { nome: c.nome, col: `var(${TINTE[c.col]?.[1] ?? '--soft'})`, spento: c.spento };
  for (const id of usati) CANALI[id] ??= { nome: id, col: 'var(--soft)', spento: true };
}
const STANZE = { nido: 'Stanza Nido', volo: 'Stanza Volo' };
const SOLUZIONI = {
  app: { nome: 'Appartamento', stanze: ['nido', 'volo'], max: 8 },
  nido: { nome: 'Stanza Nido', stanze: ['nido'], max: 4 },
  volo: { nome: 'Stanza Volo', stanze: ['volo'], max: 2 },
  due: { nome: 'Nido e Volo', stanze: ['nido', 'volo'], max: 6 }
};
const STAGIONI = ['Bassa', 'Media', 'Alta'];
const CATEGORIE = ['Pulizie e lavanderia', 'Utenze', 'Manutenzione', 'Spesa per gli ospiti', 'Tasse e commercialista', 'Altro'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const GIORNI = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];

// Le date sono testi AAAA-MM-GG; i calcoli usano mezzogiorno per evitare l'ora legale.
const D = s => new Date(s + 'T12:00:00');
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const piu = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const oggi = () => iso(new Date());
const breve = s => `${D(s).getDate()} ${MESI[D(s).getMonth()].slice(0, 3)}`;
const lunga = s => `${GIORNI[D(s).getDay()]} ${D(s).getDate()} ${MESI[D(s).getMonth()]}`;
const euro = n => Math.round(n).toLocaleString('it-IT', { useGrouping: true }) + ' €';
const plur = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;

const stagione = s => { const m = D(s).getMonth() + 1; return m === 7 || m === 8 ? 2 : m === 6 || m === 9 ? 1 : 0; };
function prezzoNotte(sol, ospiti, giorno, p = S.sito.prezzi) {
  const t = stagione(giorno), camera = n => p['c' + Math.min(4, Math.max(2, n))][t];
  if (sol === 'app') return p.app[t];
  if (sol === 'volo') return p.c2[t];
  if (sol === 'due') return p.c2[t] + camera(ospiti - 2);
  return camera(ospiti);
}
function prezzoTotale(sol, ospiti, dal, al, p) {
  let t = 0;
  for (let g = dal; g < al; g = piu(g, 1)) t += prezzoNotte(sol, ospiti, g, p);
  return t;
}
const stanzeDi = b => SOLUZIONI[b.sol].stanze;
const occupa = b => b.stato === 'confermata' || b.stato === 'chiuso';
// Appartamento e camere sono le stesse stanze: basta una stanza in comune per essere in conflitto.
function conflitti(sol, dal, al, escluso) {
  const r = SOLUZIONI[sol].stanze;
  return S.pren.filter(b => b.id !== escluso && occupa(b) && b.dal < al && b.al > dal && stanzeDi(b).some(x => r.includes(x)));
}
const confermate = () => S.pren.filter(b => b.stato === 'confermata');
const situazione = b => b.stato === 'richiesta' ? 'Da confermare' : b.stato === 'annullata' ? 'Annullata' : b.stato === 'chiuso' ? 'Chiuso' :
  b.al < oggi() ? 'Conclusa' : b.dal <= oggi() ? 'In casa' : 'Confermata';
const commissione = b => b.totale * (S.imp.comm[b.canale] || 0) / 100;

// Quota di notti occupate in un mese (AAAA-MM), contando le due stanze
function occupazione(mese) {
  const [Y, M] = mese.split('-').map(Number), n = new Date(Y, M, 0).getDate(); let occ = 0;
  for (let i = 0; i < n; i++) { const g = piu(`${mese}-01`, i); for (const b of confermate()) if (b.dal <= g && b.al > g) occ += stanzeDi(b).length; }
  return { notti: occ, libere: n * 2 - occ, quota: Math.round(occ / n / 2 * 100) };
}
// Alba e tramonto a Lapedona (43.11 N, 13.77 E) e fase della luna, calcolati qui senza servizi esterni. Scarto di un paio di minuti.
function cieloDi(g) {
  const d = D(g), N = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5), rad = Math.PI / 180, a = 2 * Math.PI / 365 * (N - 1);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(a) - .032077 * Math.sin(a) - .014615 * Math.cos(2 * a) - .040849 * Math.sin(2 * a));
  const dec = .006918 - .399912 * Math.cos(a) + .070257 * Math.sin(a) - .006758 * Math.cos(2 * a) + .000907 * Math.sin(2 * a) - .002697 * Math.cos(3 * a) + .00148 * Math.sin(3 * a);
  const ora = Math.acos(Math.cos(90.833 * rad) / (Math.cos(43.11 * rad) * Math.cos(dec)) - Math.tan(43.11 * rad) * Math.tan(dec)) / rad, t = m => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) + m * 6e4;
  return { alba: t(720 - 4 * (13.77 + ora) - eq), tramonto: t(720 - 4 * (13.77 - ora) - eq), luna: ((d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588 % 1 + 1) % 1 };
}

function conti(anno, mese) {
  const pre = mese == null ? String(anno) : `${anno}-${String(mese + 1).padStart(2, '0')}`;
  const pr = confermate().filter(b => b.dal.startsWith(pre)), sp = S.spese.filter(x => x.data.startsWith(pre));
  const som = (a, f) => a.reduce((t, x) => t + f(x), 0), perCanale = {};
  for (const c in CANALI) perCanale[c] = som(pr.filter(b => b.canale === c), b => b.totale);
  const entrate = som(pr, b => b.totale), comm = som(pr, commissione), spese = som(sp, x => x.importo);
  return { pr, sp, perCanale, entrate, comm, spese, resta: entrate - comm - spese, notti: som(pr, b => diff(b.dal, b.al)), daIncassare: som(pr, b => b.totale - b.pagato) };
}

// Alla conferma nascono da sole le cose da fare di quel soggiorno.
function faccende(b) {
  if (S.fare.some(f => f.pren === b.id)) return;
  const dove = SOLUZIONI[b.sol].nome, n = b.nome.split(' ').pop();
  S.fare.push(
    { id: nid(), testo: `Preparare ${dove} per ${n}`, chi: 'Graziella', quando: b.dal, fatto: false, pren: b.id },
    { id: nid(), testo: `Inviare i documenti di ${n} alla Questura`, chi: 'Alex', quando: b.dal, fatto: !!b.schedina, pren: b.id, tipo: 'schedina' },
    { id: nid(), testo: `Pulire ${dove} dopo ${n}`, chi: 'Graziella', quando: b.al, fatto: false, pren: b.id });
}

// Un promemoria al mese per le presenze da comunicare alla Regione. Il codice fisso evita doppioni tra i due utenti.
function presenze() {
  const T = oggi(), [y, m] = T.split('-').map(Number);
  for (const n of [m - 2, m - 1]) {
    const da = iso(new Date(y, n, 1, 12)), a = iso(new Date(y, n + 1, 1, 12)), id = 'xistat' + da.slice(0, 7).replace('-', '');
    if (S.fare.some(f => f.id === id) || !confermate().some(b => b.dal < a && b.al > da)) continue;
    S.fare.push({ id, testo: `Inviare le presenze di ${MESI[D(da).getMonth()]} alla Regione`, chi: 'Alex', quando: piu(a, 4), fatto: false, tipo: 'istat' });
  }
}

const SITO = {
  prezzi: { c2: [50, 60, 75], c3: [70, 80, 95], c4: [85, 100, 115], app: [90, 120, 160] },
  home: { titolo: 'Eleganza e relax tra colline e mare', testo: 'Appartamento o bed & breakfast in una casa sulle colline del Fermano, con terrazzo panoramico, a dieci minuti dalle spiagge dell\'Adriatico.', foto: '' },
  app: { titolo: 'Appartamento', testo: 'Tutta la casa per voi: ideale per famiglie e gruppi fino a 8 persone.', foto: '' },
  nido: { titolo: 'Stanza Nido', testo: 'La stanza più grande della casa, perfetta per famiglie: quadrupla, con bagno privato.', foto: '' },
  volo: { titolo: 'Stanza Volo', testo: 'Una stanza raccolta per due persone, con bagno privato.', foto: '' },
  contatti: { titolo: 'Contatti e prenotazioni', testo: 'Rispondiamo personalmente a ogni richiesta di disponibilità e prezzi.', tel1: '392 358 4154', tel2: '347 591 0138', email: 'ilterrazzodellerondini@gmail.com', cin: '' },
  rondi: [
    { q: 'Quanto dista il mare?', a: 'Il mare è a circa 10 minuti in auto (8 km): le spiagge più vicine sono quelle di Pedaso e Marina di Altidona.' },
    { q: 'Sono ammessi animali?', a: 'Sì, gli animali sono ammessi, anche i cani, senza supplementi e senza limiti di taglia.' },
    { q: "C'è la colazione?", a: 'La colazione per ora non è inclusa, ma troverete qualche piccola cosa da mangiare.' },
    { q: 'A che ora sono check-in e check-out?', a: 'Il check-in è dalle 13:00, il check-out entro le 10:00.' }
  ]
};
const MODELLI = [
  { nome: 'Date libere', testo: 'Ciao {nome}, grazie per averci scritto! Dal {dal} al {al} è libero: {soluzione}, totale {totale}. Se per te va bene, confermiamo la prenotazione. Alex e Graziella' },
  { nome: 'Prenotazione confermata', testo: 'Ciao {nome}, la prenotazione è confermata: {soluzione}, dal {dal} al {al}, totale {totale}. Il check-in è dalle 13:00, in Via Madonna Manù 51 a Lapedona. A presto, Alex e Graziella' },
  { nome: 'Come arrivare', testo: 'Ciao {nome}, vi aspettiamo il {dal} dalle 13:00. Dalla A14 uscite a Pedaso e salite verso Lapedona: siamo in Via Madonna Manù 51, con parcheggio privato. A che ora pensate di arrivare?' },
  { nome: 'Date non disponibili', testo: 'Ciao {nome}, grazie per averci scritto. Purtroppo dal {dal} al {al} siamo già al completo. Avete altre date possibili?' },
  { nome: 'Documenti', testo: 'Ciao {nome}, per la registrazione obbligatoria ci servono i documenti di tutti gli ospiti. Potete mostrarceli all\'arrivo. Grazie!' },
  { nome: 'Grazie e recensione', testo: 'Ciao {nome}, grazie per essere stati con noi! Se vi siete trovati bene, una recensione ci aiuta molto. Tornate presto, Alex e Graziella' }
];

// Casuali, così due persone che aggiungono voci nello stesso momento non si pestano
const nid = () => 'x' + [...crypto.getRandomValues(new Uint8Array(12))].map(n => (n % 36).toString(36)).join('');
let S;
// Disposizione iniziale dei widget nella panoramica
const PRIMI = [['oggi', 12], ['richieste', 4], ['giorni', 8], ['fare', 4], ['incassi', 4], ['canali', 4], ['stanze', 4], ['arrivi', 4], ['posta', 4], ['cielo', 6], ['occupazione', 6], ['obblighi', 12]].map(([id, l]) => ({ id, l, on: true }));
// Colori che si possono dare ai widget: i primi sei chiari, gli altri pieni
const COLORI = { bianco: 'Bianco', sabbia: 'Sabbia', salvia: 'Salvia', acqua: 'Acqua', rosa: 'Rosa', lilla: 'Lilla', verde: 'Verde logo', mare: 'Blu mare', terra: 'Terracotta', notte: 'Notte' };
// I widget aggiunti dopo che una persona ha già sistemato i suoi finiscono in fondo
const completa = l => [...l.filter(x => PRIMI.some(p => p.id === x.id)), ...structuredClone(PRIMI.filter(p => !l.some(x => x.id === p.id)))];
const vuoto = () => ({
  v: 1, pren: [], fare: [], spese: [], posta: [], sito: structuredClone(SITO), online: structuredClone(SITO),
  imp: { comm: { sito: 0, booking: 15, airbnb: 15.5, telefono: 0 }, tassa: 0, canali: canaliBase(), attivita: { nome: 'Il Terrazzo delle Rondini', via: 'Via Madonna Manù 51', comune: 'Lapedona', provincia: 'FM', tel1: SITO.contatti.tel1, tel2: SITO.contatti.tel2, email: SITO.contatti.email, altro: [] } }, stato: { nido: 'ok', volo: 'ok' }, widget: null
});

function datiEsempio() {
  const T = oggi(), Y = D(T).getFullYear(); let seme = 7;
  const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647, da = a => a[Math.floor(caso() * a.length)];
  S = vuoto(); S.stato.volo = 'pulire';
  const NOMI = ['Marco Bellini', 'Giulia Ferretti', 'Anna Moroni', 'Luca Sartori', 'Paolo Conti', 'Elena Galli', 'Sofia Marchetti', 'Davide Riva', 'Chiara Fontana', 'Stefano Villa', 'Laura Pagani', 'Andrea Monti', 'Federica Leone', 'Matteo Basile', 'Hanna Vogel', 'Jonas Keller', 'Claire Dumont', 'Pieter de Wit', 'Emma Lindgren', 'Tom Harris'];
  const PAESI = ['Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Italia', 'Germania', 'Svizzera', 'Francia', 'Paesi Bassi', 'Svezia', 'Regno Unito'];
  const metti = (i, canale, sol, dal, al, ospiti, stato = 'confermata', o = {}) => {
    const nome = o.nome || NOMI[i], totale = stato === 'chiuso' ? 0 : prezzoTotale(sol, ospiti, dal, al), passata = al <= T;
    const b = { id: nid(), nome, paese: PAESI[i] || 'Italia', tel: '000 000 01' + String(i + 10), email: nome.toLowerCase().replace(/ /g, '.') + '@esempio.it', canale, sol, dal, al, ospiti, bambini: 0, stato, totale, pagato: passata ? totale : stato === 'confermata' && canale !== 'booking' ? Math.round(totale * .3) : 0, schedina: dal < T, note: '', ...o };
    S.pren.push(b); return b;
  };
  // Settimane intorno a oggi
  const p = n => piu(T, n);
  metti(3, 'booking', 'nido', p(-2), p(1), 4, 'confermata', { bambini: 2, note: 'Hanno chiesto la culla.' });
  metti(16, 'airbnb', 'volo', p(-3), p(0), 2);
  metti(1, 'sito', 'volo', p(0), p(3), 2, 'confermata', { note: 'Arrivano verso le 17.' });
  metti(4, 'telefono', 'app', p(7), p(11), 7, 'confermata', { bambini: 2 });
  metti(15, 'booking', 'volo', p(13), p(16), 2);
  metti(8, 'airbnb', 'nido', p(27), p(30), 3);
  metti(0, 'chiuso', 'due', p(19), p(23), 0, 'chiuso', { canale: '', nome: 'Manutenzione caldaia', tel: '', email: '' });
  const r1 = metti(6, 'sito', 'nido', p(14), p(17), 3, 'richiesta', { bambini: 1, note: 'Possiamo arrivare la sera tardi?' });
  const r2 = metti(11, 'sito', 'volo', p(4), p(6), 2, 'richiesta');
  const r3 = metti(14, 'sito', 'app', p(9), p(12), 6, 'richiesta');
  // Stagione passata e prima parte della prossima
  const riempi = (anno, m, quante) => {
    for (let k = 0, giri = 0; k < quante && giri < 200; giri++) {
      const c = caso(), sol = c < .25 ? 'app' : c < .62 ? 'nido' : 'volo', dal = `${anno}-${String(m + 1).padStart(2, '0')}-${String(1 + Math.floor(caso() * 28)).padStart(2, '0')}`;
      const al = piu(dal, 2 + Math.floor(caso() * (m > 4 && m < 9 ? 5 : 2)));
      if (!(al < p(-4) || dal > p(35)) || conflitti(sol, dal, al).length) continue;
      const osp = sol === 'app' ? 5 + Math.floor(caso() * 4) : sol === 'nido' ? 2 + Math.floor(caso() * 3) : 2, x = caso();
      const i = Math.floor(caso() * NOMI.length), est = i > 13, j = est ? 14 + Math.floor(caso() * 6) : Math.floor(caso() * 14);
      metti(i, x < .38 ? 'booking' : x < .62 ? 'airbnb' : x < .85 ? 'sito' : 'telefono', sol, dal, al, osp, 'confermata', { nome: NOMI[i].split(' ')[0] + ' ' + NOMI[j].split(' ').slice(1).join(' '), paese: PAESI[j] }); k++;
    }
  };
  [2, 2, 3, 5, 5, 9, 13, 14, 8, 4, 2, 2].forEach((q, m) => { riempi(Y - 1, m, Math.ceil(q * .7)); riempi(Y, m, q); });
  [0, 0, 0, 2, 1, 3, 5, 6, 2].forEach((q, m) => q && riempi(Y + 1, m, q));
  // Spese
  const spesa = (data, cat, desc, importo) => data <= T && S.spese.push({ id: nid(), data, cat, desc, importo });
  for (const anno of [Y - 1, Y]) for (let m = 0; m < 12; m++) {
    const g = d => `${anno}-${String(m + 1).padStart(2, '0')}-${d}`, n = conti(anno, m).pr.length;
    spesa(g('08'), 'Utenze', 'Luce, gas e acqua', 85 + n * 7);
    if (n) { spesa(g('20'), 'Pulizie e lavanderia', 'Lavanderia lenzuola', n * 14); spesa(g('18'), 'Spesa per gli ospiti', 'Acqua, caffè, biscotti', n * 6); }
  }
  spesa(`${Y}-05-12`, 'Manutenzione', 'Pulizia condizionatori', 180); spesa(`${Y}-04-22`, 'Altro', 'Cuscini e teli nuovi', 240); spesa(`${Y}-06-15`, 'Tasse e commercialista', 'Commercialista', 350);
  // Cose da fare
  confermate().filter(b => b.al >= p(-1) && b.dal < p(35)).forEach(faccende);
  S.fare.forEach(f => { if (f.quando < T) f.fatto = true; });
  S.fare.push({ id: nid(), testo: 'Comprare detersivo e sacchetti', chi: 'Graziella', quando: p(-1), fatto: false },
    { id: nid(), testo: 'Fotografare le due stanze per il sito', chi: 'Alex', quando: p(3), fatto: false },
    { id: nid(), testo: 'Inviare le presenze del mese alla Regione', chi: 'Alex', quando: iso(new Date(D(T).getFullYear(), D(T).getMonth() + 1, 5, 12)), fatto: false, tipo: 'istat' });
  // Posta
  const msg = (b, letto, ...m) => S.posta.push({ id: nid(), pren: b.id, letto, msgs: m.map(([chi, testo, ore]) => ({ chi, testo, quando: Date.now() - ore * 36e5 })) });
  msg(r1, false, ['ospite', 'Buongiorno, siamo due adulti e una bambina. La Stanza Nido è libera? Possiamo arrivare la sera tardi?', 1]);
  msg(S.pren[2], false, ['ospite', 'Ciao, il parcheggio è dentro la proprietà?', 22], ['noi', 'Ciao Giulia, sì, è privato e gratuito.', 21], ['ospite', 'Perfetto, arriviamo verso le 17.', 2]);
  msg(r3, true, ['ospite', 'Hallo! Siamo sei amici, vorremmo tutta la casa. È possibile portare un cane?', 27]);
  msg(S.pren[3], true, ['ospite', 'Vi mando l\'acconto oggi. A che ora possiamo entrare?', 70], ['noi', 'Ricevuto, grazie! Dalle 13:00 la casa è vostra.', 68]);
}

// Differenze tra due stati, voce per voce: { pren: { id: prenotazione | null }, sito: { home: {…} }, widget: […] }.
// Servono a salvare solo quello che è cambiato e ad annullare un'azione senza toccare il resto.
const ELENCHI = ['pren', 'fare', 'spese', 'posta'], GRUPPI = ['sito', 'online', 'imp', 'stato'];
const canone = x => JSON.stringify(x, (_, y) => y && typeof y === 'object' && !Array.isArray(y) ? Object.fromEntries(Object.entries(y).sort(([a], [b]) => a < b ? -1 : 1)) : y);
function differenze(a, b) {
  const m = {}, copia = x => x === undefined ? null : structuredClone(x), metti = (k, c, x) => (m[k] ??= {})[c] = copia(x);
  for (const k of ELENCHI) {
    const prima = new Map(a[k].map(x => [x.id, canone(x)])), dopo = new Set(b[k].map(x => x.id));
    for (const x of b[k]) if (prima.get(x.id) !== canone(x)) metti(k, x.id, x);
    for (const x of a[k]) if (!dopo.has(x.id)) metti(k, x.id);
  }
  for (const k of GRUPPI) for (const c in b[k]) if (canone(a[k][c]) !== canone(b[k][c])) metti(k, c, b[k][c]);
  if (canone(a.widget) !== canone(b.widget)) m.widget = copia(b.widget);
  return m;
}
function unisci(s, m) {
  const r = structuredClone(s), y = structuredClone(m);
  for (const k of ELENCHI) for (const id in y[k]) { const i = r[k].findIndex(x => x.id === id), x = y[k][id]; if (!x) { if (i >= 0) r[k].splice(i, 1); } else if (i >= 0) r[k][i] = x; else r[k].push(x); }
  for (const k of GRUPPI) Object.assign(r[k], y[k]);
  if ('widget' in y) r.widget = y.widget;
  return r;
}

// La versione di prova tiene dati inventati nel browser; quella vera usa archivio.js e non lascia nulla sul dispositivo.
const PROVA = 'prova' in document.body.dataset;
const CHIAVE = 'rondini-gestionale-prova';
function salva() { if (!PROVA) return Archivio.salva(); try { localStorage.setItem(CHIAVE, JSON.stringify(S)); } catch { /* spazio pieno o memoria spenta: si continua senza salvare */ } }
function carica() {
  try { const x = JSON.parse(localStorage.getItem(CHIAVE)); if (x?.v === 1) { S = x; S.imp = { ...vuoto().imp, ...S.imp }; return; } } catch { /* si riparte dagli esempi */ }
  datiEsempio();
}
