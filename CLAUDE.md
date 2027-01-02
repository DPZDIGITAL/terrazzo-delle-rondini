# Regole per chi modifica il codice

- Cerca nella tabella "Dove si trova cosa" del README il file giusto e modifica solo quello che serve alla richiesta.
- Non modificare `dist/`: la scrive `npm run build`. `site.js`, `style.css`, `gestionale/app.js` e `gestionale/stile.css` nascono dai pezzi elencati in `scripts/pezzi.mjs`, e l'ordine conta.
- Sito, gestionale e check-in restano separati: una modifica al sito non tocca `gestionale/`, e viceversa.
- Ogni unione a `main` va online su un sito con prenotazioni vere: serve l'ok del proprietario.
- Il repository è pubblico: niente dati personali, password o chiavi.
