/* ---------- Attività: dati della casa, proprietario e documenti ---------- */
const INFO = [
  ['La struttura', 'casa', { nome: 'Nome', tipologia: ['Tipo di attività', 'B&B, appartamento…'], via: 'Via e numero', cap: 'CAP', comune: 'Comune', provincia: 'Provincia', catasto: ['Dati catastali', 'Foglio, particella, subalterno'] }],
  ['Codici e permessi', 'codici', { cin: ['CIN', 'Codice identificativo nazionale'], cir: ['CIR', 'Codice regionale'], scia: ['SCIA', 'Numero e data'], categoria: 'Classificazione' }],
  ['Statistiche della Regione', 'codici', { ross: ['Codice struttura Ross1000', 'Lo trovi nel portale Istrice'], camere: ['Camere', 'Come nel portale'], letti: ['Letti totali', 'Come nel portale'] }],
  ['Proprietario', 'persona', { proprietario: 'Nome e cognome', cf: 'Codice fiscale', piva: 'Partita IVA', nascita: ['Nato/a a, il', 'Luogo e data'], residenza: 'Residenza' }],
  ['Contatti', 'contatti', { tel1: 'Telefono di Alex', tel2: 'Telefono di Graziella', email: 'Email', pec: 'PEC', sito: 'Sito web', emergenze: ['Numeri utili', 'Idraulico, elettricista…'] }],
  ['Banca e assicurazione', 'banca', { intestatario: ['Intestatario del conto', 'Nome e cognome, per i bonifici degli ospiti'], iban: 'IBAN', banca: 'Banca', assicurazione: 'Assicurazione', polizza: ['Polizza', 'Numero e scadenza'], commercialista: 'Commercialista' }],
];
const TIPIDOC = ['Licenze e permessi', 'Contratti', 'Assicurazione', 'Tasse e fatture', 'Documenti del proprietario', 'Casa e impianti', 'Altro'];
const scadenza = g => { const n = diff(oggi(), g), t = `${breve(g)} ${g.slice(0, 4)}`; return n < 0 ? `<em class="male">Scaduto il ${t}</em>` : n <= 60 ? `<em class="male">Scade tra ${plur(n, 'giorno', 'giorni')}</em>` : `Scade il ${t}`; };
const vociDoc = () => documenti ? documenti.map(d => `<div class="stanza"><div class="conp"><span class="foglio" aria-hidden="true">${d.mime === 'application/pdf' ? 'PDF' : 'Foto'}</span><span><b>${e(d.nome)}</b><small>${e(d.tipo)}</small>${d.scade ? `<small>${scadenza(d.scade)}</small>` : ''}</span></div><button class="btn g" data-a="doc" data-id="${d.id}" aria-label="Apri ${e(d.nome)}">Apri</button></div>`).join('') || '<p class="vuoto">Nessun documento. Carica SCIA, polizza, contratti: PDF o foto.</p>' : '<p class="vuoto">Carico i documenti…</p>';
const pieni = () => { const k = INFO.flatMap(g => Object.keys(g[2])); return [k.filter(x => S.imp.attivita[x]?.trim()).length, k.length]; };
const barraInfo = () => { const [n, t] = pieni(); return `<div><b>${n === t ? 'Tutto compilato' : `${n} informazioni su ${t}`}</b><small>Si salvano da sole mentre scrivi. Le vedete solo voi: sul sito non cambia nulla.</small></div><i class="riempie"><u style="width:${n / t * 100}%"></u></i>`; };
function attivita() {
  const x = S.imp.attivita; if (capo()) caricaDa('documenti', 'documenti');
  const inp = (k, d) => { const [n, p] = [d].flat(); return campo(`at-${k}`, n, x[k] ?? '', { tel1: 'tel', tel2: 'tel', email: 'email', pec: 'email' }[k] ?? 'text', `data-i="${k}" maxlength="300" autocomplete="off"${p ? ` placeholder="${p}"` : ''}`); };
  return `<section class="w salvia barrasito" id="barrainfo">${barraInfo()}</section><div class="griglia">${INFO.map(([t, , c]) => `<section class="w l6"><h2>${t}</h2><div class="due moduli">${Object.entries(c).map(([k, d]) => inp(k, d)).join('')}</div></section>`).join('')}
  <section class="w l6"><h2>Altre informazioni</h2><p>Quello che serve a voi: contatori, chiavi, caldaia, fornitori.</p>${campo('at-wifi', 'Wi-Fi, nome e password', x.wifi ?? '', 'text', 'data-i="wifi" maxlength="300" autocomplete="off"')}${x.altro.map((a, i) => `<div class="voce-i">${campo(`al-n${i}`, 'Nome', a.n, 'text', `data-al="${i}.n" maxlength="80"`)}${campo(`al-v${i}`, 'Valore', a.v, 'text', `data-al="${i}.v" maxlength="1000"`)}<button class="tondo" data-a="info-via" data-i="${i}" aria-label="Elimina ${e(a.n) || 'voce'}">✕</button></div>`).join('')}<label class="c" for="at-note"><span>Note</span><textarea id="at-note" rows="3" data-i="note" maxlength="4000">${e(x.note ?? '')}</textarea></label><div class="barraf sotto"><button class="btn g" data-a="info-piu">Aggiungi una voce</button></div></section>
  ${capo() ? `<section class="w l12"><h2>Documenti</h2><p>Restano in un archivio privato, li apre solo chi amministra. Se metti la scadenza, qui vedi quando si avvicina.</p><div id="documenti">${vociDoc()}</div><div class="barraf sotto"><button class="btn" data-a="doc-nuovo">Carica un documento</button></div></section>` : ''}</div>`;
}
// Le foto del telefono si rimpiccioliscono prima di partire; i PDF restano come sono
async function pacco(f) {
  if (!f.type.startsWith('image/')) return new Uint8Array(await f.arrayBuffer());
  const im = await createImageBitmap(f), k = Math.min(1, 2200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .85))).arrayBuffer());
}
const inBase64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };

