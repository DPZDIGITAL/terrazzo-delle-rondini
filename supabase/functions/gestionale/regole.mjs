// Controlli sui dati in arrivo. Ogni voce viene ricostruita campo per campo: quello che non è previsto non entra in archivio.
export class Rifiuto extends Error { constructor(stato, messaggio) { super(messaggio); this.stato = stato; } }
const no = t => { throw new Rifiuto(400, t); };

const testo = (x, max, nome) => typeof x === 'string' && x.length <= max ? x : no(`Testo non valido: ${nome}`);
const numero = (x, min, max, nome) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : no(`Numero non valido: ${nome}`);
const intero = (x, min, max, nome) => Number.isInteger(x) ? numero(x, min, max, nome) : no(`Numero non valido: ${nome}`);
const uno = (x, lista, nome) => lista.includes(x) ? x : no(`Valore non valido: ${nome}`);
const giorno = (x, nome) => typeof x === 'string' && /^20\d\d-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x ? x : no(`Data non valida: ${nome}`);
const oggetto = (x, nome) => x && typeof x === 'object' && !Array.isArray(x) ? x : no(`Dati non validi: ${nome}`);
export const idValido = x => typeof x === 'string' && /^x[a-z0-9]{4,40}$/.test(x);

const MAX = { app: 8, due: 6, nido: 4, volo: 2 }, CANALI = ['sito', 'booking', 'airbnb', 'telefono'];
const CATEGORIE = ['Pulizie e lavanderia', 'Utenze', 'Manutenzione', 'Spesa per gli ospiti', 'Tasse e commercialista', 'Altro'];
const WIDGET = ['oggi', 'richieste', 'giorni', 'fare', 'incassi', 'canali', 'stanze', 'arrivi', 'posta', 'obblighi', 'cielo', 'occupazione'];
const COLORI = ['bianco', 'sabbia', 'salvia', 'acqua', 'rosa', 'lilla', 'verde', 'mare', 'terra', 'notte'];

const VOCI = {
  pren(x) {
    const stato = uno(x.stato, ['richiesta', 'confermata', 'annullata', 'chiuso'], 'stato'), chiuso = stato === 'chiuso', sol = uno(x.sol, Object.keys(MAX), 'soluzione');
    const b = {
      id: x.id, nome: testo(x.nome, 120, 'nome').trim() || no('Manca il nome'), paese: testo(x.paese ?? '', 60, 'paese'), tel: testo(x.tel ?? '', 40, 'telefono'), email: testo(x.email ?? '', 200, 'email'),
      canale: chiuso ? '' : uno(x.canale, CANALI, 'canale'), sol, dal: giorno(x.dal, 'arrivo'), al: giorno(x.al, 'partenza'), ospiti: chiuso ? 0 : intero(x.ospiti, 1, MAX[sol], 'ospiti'), bambini: chiuso ? 0 : intero(x.bambini ?? 0, 0, 7, 'bambini'),
      stato, totale: numero(x.totale ?? 0, 0, 1e6, 'totale'), pagato: numero(x.pagato ?? 0, 0, 1e6, 'pagato'), schedina: x.schedina === true, note: testo(x.note ?? '', 2000, 'note')
    };
    return b.al > b.dal ? b : no('La partenza deve essere dopo l\'arrivo');
  },
  fare: x => ({ id: x.id, testo: testo(x.testo, 300, 'cosa da fare').trim() || no('Manca il testo'), chi: testo(x.chi ?? '', 60, 'chi'), quando: giorno(x.quando, 'quando'), fatto: x.fatto === true, ...(idValido(x.pren) && { pren: x.pren }), ...(['schedina', 'istat'].includes(x.tipo) && { tipo: x.tipo }) }),
  spese: x => ({ id: x.id, data: giorno(x.data, 'data'), cat: uno(x.cat, CATEGORIE, 'categoria'), desc: testo(x.desc, 200, 'descrizione').trim() || no('Manca la descrizione'), importo: numero(x.importo, 0.01, 1e6, 'importo') })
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
const SEZIONI = {
  sito: SITO,
  imp: { comm: x => Object.fromEntries(CANALI.map(c => [c, numero(oggetto(x, 'commissioni')[c], 0, 50, 'commissione')])) },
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

export const RUOLI = ['amministratore', 'collaboratore'];
export const persona = x => {
  const nome = testo(x.nome, 60, 'nome').trim() || no('Manca il nome'), email = testo(x.email ?? '', 200, 'email').trim().toLowerCase();
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) no('Email non valida');
  return { nome, email, ruolo: uno(x.ruolo, RUOLI, 'ruolo') };
};
export const password = x => typeof x === 'string' && x.length >= 8 && new TextEncoder().encode(x).length <= 72 ? x : no('La password deve avere almeno 8 caratteri, e non più di 72.');
export const uuid = x => typeof x === 'string' && /^[0-9a-f-]{36}$/.test(x) ? x : no('Persona non valida');
