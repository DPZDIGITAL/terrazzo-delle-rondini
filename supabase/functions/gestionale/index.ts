// Edge Function del gestionale, a Francoforte accanto ai dati. Il sito la raggiunge da /api/gestionale (vedi netlify.toml).
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { crea } from './servizio.mjs';

const url = Deno.env.get('SUPABASE_URL')!;
const chiave = (nuove: string, vecchia: string) => { try { const k = JSON.parse(Deno.env.get(nuove) ?? '{}').default; if (k) return k; } catch { /* si usa la chiave precedente */ } return Deno.env.get(vecchia)!; };
const segreta = chiave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), pubblica = chiave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const opzioni = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const capo = createClient(url, segreta, opzioni), nuovo = () => createClient(url, pubblica, opzioni);

// deno-lint-ignore no-explicit-any
const sessione = (d: any) => d.session && { accesso: d.session.access_token, rinnovo: d.session.refresh_token, utente: d.session.user.id };
// deno-lint-ignore no-explicit-any
const oNulla = (e: any) => { if (e && (!e.status || e.status === 429 || e.status >= 500)) throw e; };

const accessi = {
  async entra(email: string, password: string) { const { data, error } = await nuovo().auth.signInWithPassword({ email, password }); oNulla(error); return error ? null : sessione(data); },
  async rinnova(refresh_token: string) { const { data, error } = await nuovo().auth.refreshSession({ refresh_token }); oNulla(error); return error ? null : sessione(data); },
  async chi(accesso: string) { const { data, error } = await nuovo().auth.getUser(accesso); oNulla(error); return error ? null : data.user.id; },
  // Solo dopo "chi", che ha già verificato la firma
  sessione(accesso: string) { try { const s = JSON.parse(atob(accesso.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).session_id; return typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s) ? s : null; } catch { return null; } },
  async crea(email: string, password: string) { const { data, error } = await capo.auth.admin.createUser({ email, password, email_confirm: true }); if (error) throw error; return data.user.id; },
  async cambia(id: string, password: string) { const { error } = await capo.auth.admin.updateUserById(id, { password, email_confirm: true }); if (error) throw error; },
  async esci(accesso: string, quali: 'global' | 'local' | 'others' = 'local') { const { error } = await capo.auth.admin.signOut(accesso, quali); if (error) throw error; },
  async elimina(id: string) { const { error } = await capo.auth.admin.deleteUser(id); if (error) throw error; }
};
const db = async (nome: string, dati: Record<string, unknown>) => { const { data, error } = await capo.rpc(nome, dati); if (error) throw error; return data; };

// Documenti dell'attività: archivio privato, si aprono con un link che dura un minuto
const armadio = capo.storage.from('documenti');
const cassetto = {
  async metti(file: string, byte: Uint8Array, contentType: string) { const { error } = await armadio.upload(file, byte, { contentType }); if (error) throw error; },
  async link(file: string) { const { data, error } = await armadio.createSignedUrl(file, 60); if (error) throw error; return data.signedUrl; },
  async togli(file: string) { const { error } = await armadio.remove([file]); if (error) throw error; }
};

// Le email di sicurezza le spedisce la funzione di Netlify, che ha la casella Gmail: qui le si dice solo quale avviso prendere
const avvisa = async (id: string, codice?: string) => { const r = await fetch('https://ilterrazzodellerondini.it/api/email', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ azione: 'avviso', id, codice }), signal: AbortSignal.timeout(15000) }); if (!r.ok) console.error('Avviso', r.status); return r.ok && (await r.json()).spedita === true; };

Deno.serve(crea({ accessi, db, cassetto, avvisa, origini: /^https:\/\/((deploy-preview-\d+--)?terrazzo-delle-rondini\.netlify\.app|(www\.)?ilterrazzodellerondini\.it)$/ }));
