# Il Terrazzo delle Rondini

Sito web del B&B Il Terrazzo delle Rondini, Via Madonna Manù 51, Lapedona (FM).

Sito statico su Netlify. `npm run build` copia le pagine in `dist`, la cartella pubblicata.

Ogni modifica a `main` va online. Se la pubblicazione fallisce con `exit code: 4` è un errore interno di Netlify: il sito resta alla versione precedente. È successo il 22 dicembre 2026 con un'anteprima dello stesso codice riuscita: la pubblicazione successiva è andata a buon fine.

## Gestionale

`gestionale/` è l'app di gestione, all'indirizzo `/gestionale/`. Il codice è pubblico, i dati no: arrivano solo dopo l'accesso.

- `dati.js` regole, prezzi e differenze tra stati; `app.js` schermate; `archivio.js` accesso e salvataggio; `casa3d.js` modellino 3D (con `lib/three.min.js`, licenza MIT); `stile.css` grafica.
- `supabase/migrations/` tabelle e funzioni SQL. Lo schema `gestionale` non è esposto, e le funzioni `g_*` le può chiamare solo la Edge Function.
- `supabase/functions/gestionale/` è l'API: accessi con Supabase Auth, permessi, controllo di ogni campo. Va installata con `verify_jwt` spento, perché verifica da sola la sessione nei cookie. Il sito la raggiunge da `/api/gestionale` (`netlify.toml`).
- `netlify/functions/battito.mjs` fa una lettura ogni 4 ore, perché il piano gratuito di Supabase mette in pausa i progetti fermi.
- Con `<body data-prova>` l'app usa dati inventati, tenuti solo nel browser, senza accesso.

Gli utenti si gestiscono dalla sezione Utenti con link personali. Il primo amministratore si crea dal database con `g_persona_nuova` e `g_link`. Le email non vanno scritte in questo repository, che è pubblico.

### Prove

Serve un Postgres locale (vedi `test/finta.mjs`). `npm test` controlla API e database. `npm run build && npm run prova` apre tutto in locale con persone inventate.

## Collegamenti del gestionale

- **Canali e attività**: stanno in `impostazioni` (gruppo `imp`, chiavi `canali`, `comm`, `attivita`). Nessun dato personale va scritto in questo repository.
- **Calendari**: `calendari.mjs` legge i link iCal dei portali e scrive i nostri, serviti da `/api/calendario/<segreto>.ics`. La lettura parte ogni 20 minuti da `pg_cron` e, di scorta, ogni 4 ore da `battito`. Le regole di importazione sono in `g_calendario_importa`, le prove in `test/calendari.test.mjs`.
- **Modulo del sito**: `site.js` invia la richiesta sia a Netlify (email) sia al gestionale, dove entra come "Da confermare".
- **Documenti**: file in un archivio privato di Supabase (`documenti`), aperti con un link di un minuto, solo per chi amministra.
- **Voci**: `spese` e `guadagni` hanno `voci` (commissioni e righe libere); `importo` resta la cifra finale, quella di partenza si ricava.
- **Email**: testi e grafica in `gestionale/email.js`, usato sia per l'anteprima sia per spedire. Il gestionale chiama `/api/email` (`netlify/functions/email.mjs`, `lib/posta.mjs`): il permesso e lo storico li dà Supabase, a spedire è Gmail con `GMAIL_USER` e `GMAIL_APP_PASSWORD`. I saluti automatici partono con `battito.mjs`, solo se accesi nella sezione Saluti (serve `CONFIRM_SECRET`).

## Sicurezza

- **Entrata**: da un dispositivo mai usato, dopo la password serve un codice mandato per email (10 minuti, 5 prove, vale solo nel browser che l'ha chiesto). Il dispositivo si riconosce dal cookie `rondini_noto`. Chi sceglie la password da un link personale non passa dal codice.
- **Tentativi**: 8 ogni quarto d'ora per email dai dispositivi sconosciuti. Quelli conosciuti hanno un conto a parte, così chi prova a caso non chiude fuori i proprietari.
- **Registro e avvisi**: `gestionale.accessi`, 90 giorni, visibile in Impostazioni. L'indirizzo di rete è solo indicativo. La Edge Function chiama `/api/email` con il codice dell'avviso, e Netlify prende da Supabase cosa spedire.
- **Modulo pubblico**: `perOspite` lascia passare nella risposta automatica solo valori previsti; al massimo 2 al giorno per indirizzo e 40 in tutto.
- **Intestazioni**: le pagine pubbliche le ricevono da `dist/_headers`, scritto da `scripts/costruisci.mjs`. Uno script o un servizio esterno nuovo va aggiunto lì, altrimenti il browser lo blocca.
- **Indirizzi**: le pagine pubbliche e il check-in chiamano `/api/sito`, lo stesso servizio di `/api/gestionale`. Il nome dell'area riservata non deve comparire nelle pagine pubbliche (lo controlla un test).
- **Sessioni**: il cookie di accesso vale solo insieme a un dispositivo conosciuto, così chi entra direttamente su Supabase non salta il codice. Le sessioni aperte prima della migrazione restano valide.
- **Muse**: IBAN, intestatario, banca, proprietario e contatti del sito aspettano sempre l'approvazione di una persona, anche se Muse può fare il resto da solo.
- **Attacchi simulati**: `test/attacchi.test.mjs`. Nel gestionale ogni testo scritto da qualcuno passa da `e()` prima di finire nella pagina.
- **Ordine di pubblicazione**: prima la migrazione `20270103100000_sicurezza.sql`, poi Netlify, per ultima la Edge Function, che ha bisogno di entrambe per mandare i codici.
