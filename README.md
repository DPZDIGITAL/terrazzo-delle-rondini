# Il Terrazzo delle Rondini

Sito web del B&B Il Terrazzo delle Rondini, Via Madonna Manù 51, Lapedona (FM).

Sito statico su Netlify. `npm run build` copia le pagine in `dist` (la cartella pubblicata) e prepara la libreria di accesso del gestionale.

## Gestionale

`gestionale/` è l'app di gestione, all'indirizzo `/gestionale/`. Il codice è pubblico, i dati no: arrivano solo dopo l'accesso.

- `dati.js` regole, prezzi e differenze tra stati; `app.js` schermate; `archivio.js` accesso e salvataggio; `casa3d.js` modellino 3D (con `lib/three.min.js`, licenza MIT); `stile.css` grafica.
- `netlify/functions/gestionale.mjs` è l'API: verifica la persona con Netlify Identity, controlla ogni campo, rifiuta le doppie prenotazioni e salva su Netlify Blobs a Francoforte, con una copia al giorno per 60 giorni.
- `netlify/functions/identity.mjs` rifiuta le iscrizioni di chi non è in elenco.
- Con `<body data-prova>` l'app usa dati inventati, tenuti solo nel browser, senza accesso.

### Per accenderlo su Netlify

1. Variabile `GESTIONALE_UTENTI`, ambito Functions: `email=Alex, email=Graziella`. Se manca non entra nessuno. Le email non vanno scritte in questo repository, che è pubblico.
2. Project configuration, Identity: attivare e impostare la registrazione su **Invite only**. Se è aperta, l'API resta chiusa.
3. Invitare le due persone da Identity: ognuna sceglie la propria password dal link ricevuto.

### Prove

`npm test` controlla l'API. `npm run build && npm run prova` apre tutto in locale con persone inventate.
