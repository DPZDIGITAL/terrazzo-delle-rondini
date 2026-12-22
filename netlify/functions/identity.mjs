// Nessuno può creare un accesso al gestionale se la sua email non è nell'elenco GESTIONALE_UTENTI.
import { utenti } from '../gestionale/servizio.mjs';

export default {
  userValidate(event) {
    if (!utenti(Netlify.env.get('GESTIONALE_UTENTI')).has(event.user.email?.toLowerCase())) return event.deny();
  }
};
