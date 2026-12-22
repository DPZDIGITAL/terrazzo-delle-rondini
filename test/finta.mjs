// Archivio locale e finto Netlify Identity per le prove. Le due persone e le password sono inventate.
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { getStore } from '@netlify/blobs';
import { BlobsServer } from '@netlify/blobs/server';

export const ELENCO = 'alex@esempio.it=Alex, graziella@esempio.it=Graziella';
export async function magazzino(nome = 'prova') {
  const server = new BlobsServer({ directory: await mkdtemp(path.join(tmpdir(), 'rondini-')), token: 'prova' }), { port } = await server.start();
  const st = getStore({ name: nome, edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, token: 'prova', siteID: 'prova', consistency: 'strong' });
  // Il server locale controlla l'etag e poi scrive in due passi; quello vero lo fa in uno solo. Qui le scritture vanno in fila, le letture restano incrociate.
  const scrivi = st.setJSON.bind(st); let fila = Promise.resolve(); st.setJSON = (...a) => { const r = fila.then(() => scrivi(...a)); fila = r.catch(() => {}); return r; };
  return { st, ferma: () => server.stop() };
}

export function finto({ durata = 3600 } = {}) {
  const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64url'), gettoni = new Map(), rinnovi = new Map(); let n = 0;
  const stato = { disable_signup: true, durata, utenti: new Map([['alex@esempio.it', { pw: 'password-di-prova-1', ok: true }], ['graziella@esempio.it', { pw: '', ok: false }], ['estraneo@esempio.it', { pw: 'password-di-prova-3', ok: true }]]), scadi: () => gettoni.clear(), blocca: () => { gettoni.clear(); rinnovi.clear(); } };
  const sessione = email => { const exp = Math.floor(Date.now() / 1000) + stato.durata, t = `${b64({ alg: 'HS256' })}.${b64({ exp, email, sub: email, n: ++n })}.firma`; gettoni.set(t, email); rinnovi.set(`r${n}`, email); return { access_token: t, token_type: 'bearer', expires_in: stato.durata, refresh_token: `r${n}` }; };
  const chi = email => ({ id: email, email, confirmed_at: stato.utenti.get(email).ok ? '2026-01-01T00:00:00Z' : '', app_metadata: {}, user_metadata: {} });
  // Risponde come /.netlify/identity/<dove>
  const rispondi = (metodo, dove, corpo, auth) => {
    const email = gettoni.get(auth?.replace('Bearer ', ''));
    if (dove === 'settings') return [200, { disable_signup: stato.disable_signup, external: {} }];
    if (dove === 'token') {
      const p = new URLSearchParams(corpo); if (p.get('grant_type') === 'refresh_token') { const m = rinnovi.get(p.get('refresh_token')); return m ? [200, sessione(m)] : [400, { error: 'invalid_grant' }]; }
      const u = stato.utenti.get(p.get('username')); return u?.ok && u.pw === p.get('password') ? [200, sessione(p.get('username'))] : [400, { error: 'invalid_grant', error_description: 'No user found with that email, or password invalid.' }];
    }
    if (dove === 'verify') { const { token, password, type } = JSON.parse(corpo); if (token === 'invito-graziella' && password) { Object.assign(stato.utenti.get('graziella@esempio.it'), { pw: password, ok: true }); return [200, sessione('graziella@esempio.it')]; } return token === 'recupero-alex' && type === 'recovery' ? [200, sessione('alex@esempio.it')] : [404, { msg: 'Token not found' }]; }
    if (dove === 'recover') return stato.utenti.has(JSON.parse(corpo).email) ? [200, {}] : [404, { msg: 'User not found' }];
    if (dove === 'logout') return [204, null];
    if (dove === 'user') { if (!email) return [401, { msg: 'Invalid token' }]; if (metodo === 'PUT') { const { password } = JSON.parse(corpo); if (password) stato.utenti.get(email).pw = password; } return [200, chi(email)]; }
    return [404, {}];
  };
  const identita = req => ({ utente: async () => { const t = req.headers.get('cookie')?.match(/nf_jwt=([^;]+)/)?.[1]; const [s, u] = rispondi('GET', 'user', '', t); return s === 200 && u.confirmed_at ? { email: u.email } : null; }, soloInvito: async () => stato.disable_signup });
  return { stato, rispondi, identita, sessione };
}
