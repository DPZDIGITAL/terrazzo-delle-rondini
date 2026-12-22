import { getStore } from '@netlify/blobs';
import { daNetlify } from '../gestionale/identita.mjs';
import { crea, utenti } from '../gestionale/servizio.mjs';

export default crea({
  identita: daNetlify,
  ammessi: () => utenti(Netlify.env.get('GESTIONALE_UTENTI')),
  // I dati degli ospiti stanno a Francoforte. Le anteprime usano un archivio separato e non vedono i dati veri.
  magazzino: c => getStore({ name: c.deploy?.context === 'production' ? 'gestionale' : 'gestionale-prova', region: 'eu-central-1', consistency: 'strong' })
});

export const config = { path: '/api/gestionale' };
