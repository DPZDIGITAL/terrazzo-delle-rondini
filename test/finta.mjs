// Per le prove: Postgres vero in locale con la migrazione del progetto, Supabase Auth finto. Persone e password sono inventate.
// Serve un Postgres raggiungibile da PROVA_DB (default: postgres://postgres@127.0.0.1:5439/postgres); lo schema viene ricreato.
import { readFile, readdir } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';

pg.types.setTypeParser(1082, x => x);
export async function database(nome) {
  const base = process.env.PROVA_DB || 'postgres://postgres@127.0.0.1:5439/postgres', capo = new pg.Client(base); await capo.connect();
  await capo.query(`drop database if exists ${nome} with (force)`); await capo.query(`create database ${nome}`);
  for (const r of ['anon', 'authenticated', 'service_role']) await capo.query(`do $$ begin create role ${r} nologin ${r === 'service_role' ? 'bypassrls' : ''}; exception when duplicate_object then null; end $$`);
  await capo.end(); const u = new URL(base); u.pathname = nome; const pool = new pg.Pool({ connectionString: u.href, max: 8 });
  await pool.query('create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique); create table auth.sessions (id uuid primary key, created_at timestamptz not null default now())');
  const cartella = new URL('../supabase/migrations/', import.meta.url); for (const f of (await readdir(cartella)).sort()) await pool.query(await readFile(new URL(f, cartella), 'utf8'));
  // Come la Edge Function: si agisce con il ruolo service_role, una transazione per chiamata
  const db = async (f, d) => {
    const c = await pool.connect(); try {
      await c.query('begin; set local role service_role'); const k = Object.keys(d), r = await c.query(`select to_jsonb(public.${f}(${k.map((n, i) => `${n} => $${i + 1}`).join(', ')})) as x`, k.map(n => d[n] && typeof d[n] === 'object' ? JSON.stringify(d[n]) : d[n]));
      await c.query('commit'); return r.rows[0].x;
    } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
  };
  return { db, pool };
}
export function accessiFinti(pool) {
  const pw = new Map(), acc = new Map(), rin = new Map(); let n = 0;
  const sessione = utente => { const accesso = `a.${++n}.x`, rinnovo = `r${n}`, s = randomUUID(); acc.set(accesso, { utente, s }); rin.set(rinnovo, { utente, s }); return { accesso, rinnovo, utente }; };
  const via = f => { for (const m of [acc, rin]) for (const [k, x] of m) if (f(x)) m.delete(k); };
  return {
    scadi: () => acc.clear(), blocca: () => { acc.clear(); rin.clear(); },
    async entra(email, p) { const r = await pool.query('select id from auth.users where email = $1', [email]), id = r.rows[0]?.id; return id && pw.get(id) === p ? sessione(id) : null; },
    async rinnova(r) { const x = rin.get(r); return x ? sessione(x.utente) : null; }, sessione: a => acc.get(a)?.s ?? null, async chi(a) { return acc.get(a)?.utente ?? null; },
    async crea(email, p) { const { rows: [{ id }] } = await pool.query('insert into auth.users (email) values ($1) returning id', [email]); pw.set(id, p); return id; },
    async cambia(id, p) { pw.set(id, p); }, async esci(a, quali = 'local') { const x = acc.get(a); if (x) via(y => quali === 'others' ? y.utente === x.utente && y.s !== x.s : y.s === x.s); },
    async elimina(id) { await pool.query('delete from auth.users where id = $1', [id]); via(x => x.utente === id); }
  };
}
// Il cookie di un dispositivo da cui il primo amministratore è già entrato: così le prove non passano ogni volta dal codice via email
export const DI_CASA = `rondini_noto=${'c'.repeat(43)}`;
// Primo amministratore, come si fa alla prima accensione
export async function primo(db, accessi, nome = 'Alex', email = 'alex@esempio.it', pw = 'password-di-prova-1') {
  const id = await db('g_persona_nuova', { p_nome: nome, p_email: email, p_ruolo: 'amministratore' }); await db('g_link', { p_id: id, p_impronta: 'prima', p_ore: 1 }); await db('g_invito_usa', { p_impronta: 'prima', p_utente: await accessi.crea(email, pw) });
  await db('g_dispositivi_solo', { p_persona: id, p_impronta: createHash('sha256').update(DI_CASA.split('=')[1]).digest('hex'), p_nome: 'Prova' }); return id;
}
// Archivio dei documenti in memoria
export function cassettoFinto() { const m = new Map(); return { m, async metti(f, b, t) { m.set(f, { b, t }); }, async link(f) { return `/__doc/${f}`; }, async togli(f) { m.delete(f); } }; }
