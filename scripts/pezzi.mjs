// I file grandi pubblicati nascono da pezzi piccoli, uno per argomento. Qui c'è l'ordine in cui la build li unisce:
// conta, perché un pezzo può usare quello che è scritto nei precedenti. Un pezzo nuovo va aggiunto all'elenco, altrimenti la build si ferma.
// "apre" e "chiude" racchiudono i pezzi che condividono le stesse variabili.
export const PEZZI = [
  {
    file: 'site.js', da: 'sito/js', gruppi: [
      { apre: '{\n', pezzi: ['base.js', 'menu.js', 'date.js', 'disponibilita.js', 'servizi.js', 'distanze.js', 'richiesta.js'], chiude: '}\n' },
      { pezzi: ['animazioni.js'] },
      { apre: "// Rondi, the little assistant: ready answers to common questions, WhatsApp when it doesn't know\n(() => {\n", pezzi: ['rondi-risposte.js', 'rondi.js'], chiude: '})();\n' },
      { pezzi: ['foto.js', 'date-vuote.js'] }
    ]
  },
  {
    file: 'style.css', da: 'sito/stile', gruppi: [{
      pezzi: ['base.css', 'testata.css', 'barra-prenota.css', 'stanze.css', 'modulo.css', 'servizi-e-contatti.css', 'pagine-interne.css', 'animazioni.css', 'rondi.css', 'cornici.css',
        'tabelle-prezzi.css', 'telefono.css', 'prezzo-a-notte.css', 'foto.css', 'privacy.css', 'domande.css', 'date.css', 'disponibilita.css', 'credito.css']
    }]
  },
  {
    file: 'gestionale/app.js', da: 'gestionale/schermate', gruppi: [{
      apre: '// Schermate del gestionale. Ogni sezione restituisce HTML; i clic passano da AZIONI tramite data-a.\n{\n',
      pezzi: ['base.js', 'calendario.js', 'panoramica.js', 'prenotazioni-e-ospiti.js', 'messaggi.js', 'cose-da-fare.js', 'contabilita.js', 'guadagni-e-spese.js', 'email-agli-ospiti.js', 'saluti.js', 'muse.js',
        'sito-web.js', 'impostazioni.js', 'attivita.js', 'utenti.js', 'finestre.js', 'whatsapp-e-check-in.js', 'azioni.js', 'moduli-e-campi.js', 'rondi.js', 'animazioni.js', 'menu.js', 'avvio.js'],
      chiude: '}\n'
    }]
  },
  {
    file: 'gestionale/stile.css', da: 'gestionale/stile', gruppi: [{
      pezzi: ['base.css', 'testata-e-menu.css', 'pulsanti-e-campi.css', 'widget.css', 'calendario.css', 'elenchi-e-sezioni.css', 'finestre-e-rondi.css', 'telefono.css', 'animazioni.css', 'colori-widget.css',
        'aspetto-e-movimento.css', 'menu-a-tendina.css', 'mare.css', 'ingresso.css', 'canali-e-attivita.css', 'muse.css', 'guadagni-e-spese.css', 'email-e-saluti.css', 'conti.css', 'credito.css']
    }]
  }
];
