// Controlli sui dati in arrivo. Ogni voce viene ricostruita campo per campo: quello che non è previsto non entra in archivio.
export class Rifiuto extends Error { constructor(stato, messaggio) { super(messaggio); this.stato = stato; } }
const no = t => { throw new Rifiuto(400, t); };

// L'archivio non accetta il carattere zero né mezzi caratteri: meglio un rifiuto chiaro che un errore a metà
export const scrivibile = x => typeof x === 'string' && x.isWellFormed() && !x.includes('\0');
const testo = (x, max, nome) => scrivibile(x) && x.length <= max ? x : no(`Testo non valido: ${nome}`);
const numero = (x, min, max, nome) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : no(`Numero non valido: ${nome}`);
const intero = (x, min, max, nome) => Number.isInteger(x) ? numero(x, min, max, nome) : no(`Numero non valido: ${nome}`);
const uno = (x, lista, nome) => lista.includes(x) ? x : no(`Valore non valido: ${nome}`);
export const giorno = (x, nome) => typeof x === 'string' && /^20\d\d-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x ? x : no(`Data non valida: ${nome}`);
const oggetto = (x, nome) => x && typeof x === 'object' && !Array.isArray(x) ? x : no(`Dati non validi: ${nome}`);
export const idValido = x => typeof x === 'string' && /^x[a-z0-9]{4,40}$/.test(x);

const MAX = { app: 8, due: 6, nido: 4, volo: 2 };
export const canale = x => typeof x === 'string' && /^[a-z][a-z0-9]{2,19}$/.test(x) ? x : no('Canale non valido');
export const soluzione = x => uno(x, Object.keys(MAX), 'soluzione');
export const MASSIMO = MAX;
export const CATEGORIE = ['Pulizie e lavanderia', 'Utenze', 'Manutenzione', 'Spesa per gli ospiti', 'Tasse e commercialista', 'Altro'];
export const GUADAGNI = ['Extra degli ospiti', 'Rimborso', 'Contributo', 'Altro'];
const WIDGET = ['oggi', 'richieste', 'giorni', 'fare', 'incassi', 'canali', 'stanze', 'arrivi', 'posta', 'obblighi', 'cielo', 'occupazione'];
const COLORI = ['bianco', 'sabbia', 'salvia', 'acqua', 'rosa', 'lilla', 'verde', 'mare', 'terra', 'notte'];

// "importo" è la cifra finale: in un guadagno le voci si tolgono dal lordo, in una spesa si aggiungono
export const cent = n => Math.round(n * 100 + 1e-7) / 100;
export const lordo = (x, segno) => cent(x.importo + segno * (x.voci ?? []).reduce((t, v) => t + v.i, 0));
function movimento(x, categorie, segno) {
  const r = { id: x.id, data: giorno(x.data, 'data'), cat: uno(x.cat, categorie, 'categoria'), desc: testo(x.desc, 200, 'motivazione').trim() || no('Manca la motivazione'), importo: cent(numero(x.importo, 0.01, 1e6, 'importo')),
    voci: elenco(x.voci ?? [], 20, 'voci', v => ({ n: testo(v.n, 60, 'nome della voce').trim() || no('Manca il nome di una voce'), p: v.p === null || v.p === undefined ? null : numero(v.p, 0, 100, 'percentuale'), i: cent(numero(v.i, 0, 1e6, 'importo della voce')) })) };
  const base = lordo(r, segno); if (base < 0) no('Le voci superano il totale'); if (r.voci.some(v => v.p !== null && Math.abs(v.i - base * v.p / 100) > .0151)) no('Una percentuale non corrisponde al suo importo'); return r;
}

const VOCI = {
  pren(x) {
    const stato = uno(x.stato, ['richiesta', 'confermata', 'annullata', 'chiuso'], 'stato'), chiuso = stato === 'chiuso', sol = uno(x.sol, Object.keys(MAX), 'soluzione');
    const b = {
      id: x.id, nome: testo(x.nome, 120, 'nome').trim() || no('Manca il nome'), paese: testo(x.paese ?? '', 60, 'paese'), tel: testo(x.tel ?? '', 40, 'telefono'), email: testo(x.email ?? '', 200, 'email'),
      canale: chiuso ? '' : canale(x.canale), sol, dal: giorno(x.dal, 'arrivo'), al: giorno(x.al, 'partenza'), ospiti: chiuso ? 0 : intero(x.ospiti, 1, MAX[sol], 'ospiti'), bambini: chiuso ? 0 : intero(x.bambini ?? 0, 0, 7, 'bambini'),
      stato, totale: numero(x.totale ?? 0, 0, 1e6, 'totale'), pagato: numero(x.pagato ?? 0, 0, 1e6, 'pagato'), schedina: x.schedina === true, note: testo(x.note ?? '', 2000, 'note')
    };
    return b.al > b.dal ? b : no('La partenza deve essere dopo l\'arrivo');
  },
  fare: x => ({ id: x.id, testo: testo(x.testo, 300, 'cosa da fare').trim() || no('Manca il testo'), chi: testo(x.chi ?? '', 60, 'chi'), quando: giorno(x.quando, 'quando'), fatto: x.fatto === true, ...(idValido(x.pren) && { pren: x.pren }), ...(['schedina', 'istat'].includes(x.tipo) && { tipo: x.tipo }) }),
  guadagni: x => movimento(x, GUADAGNI, 1),
  spese: x => movimento(x, CATEGORIE, -1)
};

const pagina = (x, extra = []) => {
  oggetto(x, 'sito'); const p = { titolo: testo(x.titolo, 200, 'titolo'), testo: testo(x.testo, 5000, 'testo') };
  if (extra.length) for (const k of extra) p[k] = testo(x[k] ?? '', 200, k);
  else { p.foto = testo(x.foto ?? '', 900_000, 'foto'); if (p.foto && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.foto)) no('Foto non valida'); }
  return p;
};
const SITO = {
  home: x => pagina(x), app: x => pagina(x), nido: x => pagina(x), volo: x => pagina(x), contatti: x => pagina(x, ['tel1', 'tel2', 'email', 'cin']),
  prezzi: x => Object.fromEntries(['c2', 'c3', 'c4', 'app'].map(k => [k, Array.isArray(oggetto(x, 'prezzi')[k]) && x[k].length === 3 ? x[k].map(n => numero(n, 0, 10000, 'prezzo')) : no('Prezzi non validi')])),
  rondi: x => Array.isArray(x) && x.length <= 80 ? x.map(r => ({ q: testo(oggetto(r, 'domanda').q, 300, 'domanda'), a: testo(r.a, 2000, 'risposta') })) : no('Risposte non valide')
};
export const TINTE = ['verde', 'menta', 'corallo', 'oro', 'blu', 'viola', 'arancio', 'vino', 'grigio', 'notte'];
const collegamento = (x, nome) => { const t = testo(x ?? '', 500, nome).trim(); if (!t) return ''; try { if (new URL(t).protocol === 'https:') return t; } catch { /* sotto */ } return no(`Il link deve iniziare con https:// (${nome})`); };
const elenco = (x, max, nome, f) => Array.isArray(x) && x.length <= max ? x.map(y => f(oggetto(y, nome))) : no(`Dati non validi: ${nome}`);
function canali(x) {
  const l = elenco(x, 30, 'canali', c => ({ id: canale(c.id), nome: testo(c.nome, 40, 'nome del canale').trim() || no('Manca il nome del canale'), col: uno(c.col, TINTE, 'colore'), link: collegamento(c.link, 'annuncio'), gestione: collegamento(c.gestione, 'gestione'), spento: c.spento === true }));
  return l.length && new Set(l.map(c => c.id)).size === l.length ? l : no('Canali non validi');
}
export const INFO = ['nome', 'tipologia', 'cin', 'cir', 'scia', 'categoria', 'ross', 'camere', 'letti', 'proprietario', 'cf', 'piva', 'nascita', 'residenza', 'via', 'cap', 'comune', 'provincia', 'catasto', 'tel1', 'tel2', 'email', 'pec', 'sito', 'intestatario', 'iban', 'banca', 'assicurazione', 'polizza', 'commercialista', 'wifi', 'emergenze', 'note'];
function attivita(x) {
  oggetto(x, 'attività'); const r = {}; for (const k of INFO) if (x[k]) r[k] = testo(x[k], k === 'note' ? 4000 : 300, k);
  r.altro = elenco(x.altro ?? [], 40, 'altre informazioni', a => ({ n: testo(a.n, 80, 'nome'), v: testo(a.v, 1000, 'valore') })); return r;
}
const SEZIONI = {
  sito: SITO,
  imp: { comm: x => Object.fromEntries(Object.entries(oggetto(x, 'commissioni')).slice(0, 60).map(([c, n]) => [canale(c), numero(n, 0, 50, 'commissione')])), canali, attivita, saluti: x => ({ it: testo(oggetto(x, 'saluti').it, 1500, 'saluti'), en: testo(x.en, 1500, 'saluti in inglese'), link: collegamento(x.link, 'recensioni') }) },
  stato: Object.fromEntries(['nido', 'volo'].map(s => [s, x => uno(x, ['ok', 'pulire'], 'stanza')]))
};
const widget = x => x === null ? null : Array.isArray(x) && x.length <= WIDGET.length ? x.map(w => ({ id: uno(oggetto(w, 'widget').id, WIDGET, 'widget'), l: uno(w.l, [4, 6, 8, 12], 'larghezza'), on: w.on === true, ...(w.c !== undefined && { c: uno(w.c, COLORI, 'colore') }) })) : no('Widget non validi');

// Restituisce le modifiche ripulite, pronte per il database, oppure rifiuta tutto.
export function convalida(m) {
  oggetto(m, 'modifiche'); const r = {};
  for (const k of Object.keys(m)) if (!Object.hasOwn(VOCI, k) && !Object.hasOwn(SEZIONI, k) && k !== 'widget') no('Modifica non prevista');
  for (const k in VOCI) if (m[k] !== undefined) {
    const righe = Object.entries(oggetto(m[k], k)); if (righe.length > 500) no('Troppe modifiche insieme'); r[k] = {};
    for (const [id, x] of righe) { if (!idValido(id)) no('Codice non valido'); if (x === null) r[k][id] = null; else { const { id: _, ...y } = VOCI[k]({ ...oggetto(x, k), id }); r[k][id] = y; } }
  }
  for (const k in SEZIONI) if (m[k] !== undefined) { r[k] = {}; for (const [c, x] of Object.entries(oggetto(m[k], k))) { if (!Object.hasOwn(SEZIONI[k], c)) no('Modifica non prevista'); r[k][c] = SEZIONI[k][c](x); } }
  if (m.widget !== undefined) r.widget = widget(m.widget);
  return r;
}

// Email dal gestionale: i tipi sono quelli di gestionale/email.js
const EMAIL = ['ricevuta', 'conferma', 'modifica', 'rifiuto', 'annullata', 'bonifico', 'pagamento', 'rimborso', 'rimborsato', 'arrivo', 'saluti', 'libero'];
export const lettera = x => ({ tipo: uno(x.tipo, EMAIL, 'tipo di email'), lingua: uno(x.lingua, ['it', 'en'], 'lingua'), oggetto: testo(x.oggetto, 200, 'oggetto').replace(/\s+/g, ' ').trim() || no('Manca l\'oggetto'), testo: testo(x.testo, 5000, 'testo').trim() || no('Manca il testo'), importo: x.importo === null || x.importo === undefined ? null : cent(numero(x.importo, 0.01, 1e6, 'importo')) });
export const segno = x => ({ canale: uno(x.canale, ['whatsapp', 'nessuno'], 'canale'), tipo: uno(x.tipo, ['saluti', 'messaggio'], 'tipo'), oggetto: testo(x.oggetto ?? '', 120, 'oggetto'), testo: testo(x.testo ?? '', 5000, 'testo') });

export const RUOLI = ['amministratore', 'collaboratore'];
export const persona = x => {
  const nome = testo(x.nome, 60, 'nome').trim() || no('Manca il nome'), email = testo(x.email ?? '', 200, 'email').trim().toLowerCase();
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) no('Email non valida');
  return { nome, email, ruolo: uno(x.ruolo, RUOLI, 'ruolo') };
};
export const password = x => typeof x === 'string' && x.length >= 8 && new TextEncoder().encode(x).length <= 72 ? x : no('La password deve avere almeno 8 caratteri, e non più di 72.');
export const uuid = x => typeof x === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x) ? x : no('Codice non valido');

// Modulo pubblico del sito. I nomi delle soluzioni sono quelli della pagina Contatti.
const DAL_SITO = { Appartamento: 'app', 'B&B, Stanza Nido (quadrupla)': 'nido', 'B&B, Stanza Volo (matrimoniale)': 'volo', 'B&B, entrambe le stanze': 'due' };
export const LISTINO = { c2: [50, 60, 75], c3: [70, 80, 95], c4: [85, 100, 115], app: [90, 120, 160] };
// Prezzo di un soggiorno secondo il listino, notte per notte
export function prezzo({ sol, dal, al, ospiti }, p) {
  const camera = (n, t) => p['c' + Math.min(4, Math.max(2, n))][t]; let r = 0;
  for (let g = Date.parse(dal); g < Date.parse(al); g += 864e5) { const m = new Date(g).getUTCMonth() + 1, t = m === 7 || m === 8 ? 2 : m === 6 || m === 9 ? 1 : 0; r += sol === 'app' ? p.app[t] : sol === 'volo' ? p.c2[t] : sol === 'due' ? p.c2[t] + camera(ospiti - 2, t) : camera(ospiti, t); }
  return r;
}
// Via i caratteri invisibili, quelli che girano il verso del testo e gli spazi doppi: resta quello che una persona scriverebbe
const pulito = (x, righe = false) => typeof x === 'string' ? x.normalize('NFC').replace(/\r\n?/g, '\n').replace(righe ? /[^\P{C}\n]/gu : /\p{C}/gu, righe ? '' : ' ').replace(righe ? /[^\S\n]+/g : /\s+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() : x;
const LINK = /https?:|www\.|<\/?[a-z]/gi;
export function richiesta(x, prezzi) {
  if (x.sito) no('Richiesta non valida.'); // campo trappola: lo compilano solo i programmi
  const nome = pulito(x.nome), telefono = pulito(x.telefono), email = pulito(x.email)?.toLowerCase?.(), note = pulito(x.note ?? '', true);
  if (typeof nome !== 'string' || !/\p{L}{2}/u.test(nome) || nome.match(LINK) || /[<>]/.test(nome)) no('Controlla il nome.');
  if (typeof telefono !== 'string' || !/^[+\d ().\/-]{6,40}$/.test(telefono) || telefono.replace(/\D/g, '').length < 6) no('Controlla il numero di telefono.');
  if (typeof email !== 'string' || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(email)) no('Controlla l\'indirizzo email.');
  if (typeof note === 'string' && (note.match(LINK)?.length ?? 0) > 2) no('Ci sono troppi link nelle richieste.');
  const sol = Object.hasOwn(DAL_SITO, x.soluzione) ? DAL_SITO[x.soluzione] : null; if (!sol) no('Soluzione non valida'); const scritti = intero(+x.ospiti, 1, 8, 'ospiti'), ospiti = Math.min(scritti, MAX[sol]);
  const b = VOCI.pren({ nome, tel: telefono, email, canale: 'sito', sol, dal: x.arrivo, al: x.partenza, ospiti, bambini: Math.min(+x.bambini || 0, ospiti), stato: 'richiesta', note: testo(note, 1800, 'note') + (scritti > ospiti ? `\nHanno scritto ${scritti} ospiti: sono troppi per questa soluzione.` : '') });
  const oggi = new Date().toISOString().slice(0, 10), p = prezzi ?? LISTINO; if (b.al <= oggi || b.dal < new Date(Date.now() - 864e5).toISOString().slice(0, 10) || (Date.parse(b.al) - Date.parse(b.dal)) / 864e5 > 90) no('Date non valide');
  b.totale = prezzo(b, p); return b;
}
// Documenti dell'attività: si guarda il contenuto, non solo il nome del file
const TIPI = { 'application/pdf': [0x25, 0x50, 0x44, 0x46], 'image/jpeg': [0xff, 0xd8, 0xff], 'image/png': [0x89, 0x50, 0x4e, 0x47], 'image/webp': [0x52, 0x49, 0x46, 0x46] };
export function documento(x) {
  const nome = testo(x.nome, 120, 'nome').trim() || no('Manca il nome del documento'), tipo = testo(x.tipo, 40, 'tipo'), scade = x.scade ? giorno(x.scade, 'scadenza') : null;
  let b; try { b = Uint8Array.from(atob(testo(x.file, 5_700_000, 'file')), c => c.charCodeAt(0)); } catch { no('Il file non si legge'); }
  if (b.length > 4_194_304) no('Il file è troppo grande: al massimo 4 MB.');
  const mime = Object.keys(TIPI).find(t => TIPI[t].every((n, i) => b[i] === n)) ?? no('Si possono caricare PDF e foto (JPG, PNG, WebP).'); return { nome, tipo, scade, mime, byte: b };
}
