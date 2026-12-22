-- Gestionale del B&B. Le tabelle stanno in uno schema non esposto; le funzioni public.g_* le può chiamare solo la Edge Function.
create schema gestionale;
revoke all on schema gestionale from public;
grant usage on schema gestionale to service_role;

create table gestionale.prenotazioni (
  id text primary key check (id ~ '^x[a-z0-9]{4,40}$'),
  nome text not null check (nome <> ''),
  paese text not null default '', tel text not null default '', email text not null default '',
  canale text not null check (canale in ('sito', 'booking', 'airbnb', 'telefono', '')),
  sol text not null check (sol in ('app', 'due', 'nido', 'volo')),
  dal date not null, al date not null check (al > dal),
  ospiti int not null, bambini int not null default 0,
  stato text not null check (stato in ('richiesta', 'confermata', 'annullata', 'chiuso')),
  totale numeric(10, 2) not null default 0, pagato numeric(10, 2) not null default 0,
  schedina boolean not null default false, note text not null default '',
  creata timestamptz not null default now(),
  -- L'appartamento e le due stanze sono gli stessi spazi: ogni stanza ha un solo soggiorno per notte.
  constraint nido_libero exclude using gist (daterange(dal, al) with &&) where (stato in ('confermata', 'chiuso') and sol in ('app', 'due', 'nido')) deferrable initially deferred,
  constraint volo_libero exclude using gist (daterange(dal, al) with &&) where (stato in ('confermata', 'chiuso') and sol in ('app', 'due', 'volo')) deferrable initially deferred
);
create table gestionale.faccende (
  id text primary key check (id ~ '^x[a-z0-9]{4,40}$'), testo text not null, chi text not null default '', quando date not null,
  fatto boolean not null default false, pren text, tipo text
);
create table gestionale.spese (
  id text primary key check (id ~ '^x[a-z0-9]{4,40}$'), data date not null, cat text not null, descrizione text not null, importo numeric(10, 2) not null check (importo > 0)
);
create table gestionale.impostazioni (gruppo text not null check (gruppo in ('sito', 'imp', 'stato')), chiave text not null, valore jsonb not null, primary key (gruppo, chiave));
create table gestionale.persone (
  id uuid primary key default gen_random_uuid(),
  utente uuid unique references auth.users (id) on delete set null,
  email text not null unique check (email = lower(email)), nome text not null check (nome <> ''),
  ruolo text not null check (ruolo in ('amministratore', 'collaboratore')), attiva boolean not null default true,
  widget jsonb, ultimo timestamptz, creata timestamptz not null default now()
);
-- Link personali per scegliere la password: si conserva solo l'impronta, uno per persona.
create table gestionale.inviti (persona uuid primary key references gestionale.persone (id) on delete cascade, impronta text not null unique, scade timestamptz not null);
create table gestionale.revisione (unica boolean primary key default true check (unica), n bigint not null);
insert into gestionale.revisione (n) values (1);
create table gestionale.copie (giorno date primary key, dati jsonb not null);

alter table gestionale.prenotazioni enable row level security;
alter table gestionale.faccende enable row level security;
alter table gestionale.spese enable row level security;
alter table gestionale.impostazioni enable row level security;
alter table gestionale.persone enable row level security;
alter table gestionale.inviti enable row level security;
alter table gestionale.revisione enable row level security;
alter table gestionale.copie enable row level security;
grant select, insert, update, delete on all tables in schema gestionale to service_role;

create function public.g_dati() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('v', 1,
    'pren', coalesce((select jsonb_agg(to_jsonb(p) - 'creata' order by p.creata, p.id) from gestionale.prenotazioni p), '[]'),
    'fare', coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(f)) order by f.quando, f.id) from gestionale.faccende f), '[]'),
    'spese', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'data', s.data, 'cat', s.cat, 'desc', s.descrizione, 'importo', s.importo) order by s.data, s.id) from gestionale.spese s), '[]'),
    'sito', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'sito'), '{}'),
    'imp', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'imp'), '{}'),
    'stato', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'stato'), '{}'));
$$;

create function public.g_leggi(p_persona uuid, p_versione text default null) returns jsonb language sql stable set search_path = '' as $$
  select case when r.n::text = p_versione then jsonb_build_object('uguale', true) else
    jsonb_build_object('versione', r.n::text, 'stato', public.g_dati() || jsonb_build_object('widget', p.widget),
      'gente', (select jsonb_agg(nome order by creata) from gestionale.persone where attiva)) end
  from gestionale.revisione r, gestionale.persone p where p.id = p_persona;
$$;

-- Applica tutte le modifiche insieme o nessuna. L'aggiornamento di revisione mette in fila chi salva nello stesso momento.
create function public.g_salva(p_persona uuid, p_mod jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare c text; g text; oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  update gestionale.revisione set n = n + 1;
  if not exists (select 1 from gestionale.copie where giorno = oggi) then
    insert into gestionale.copie values (oggi, public.g_dati());
    delete from gestionale.copie where giorno < oggi - 60;
  end if;

  delete from gestionale.prenotazioni p using jsonb_each(coalesce(p_mod -> 'pren', '{}')) e where p.id = e.key and e.value = 'null';
  insert into gestionale.prenotazioni (id, nome, paese, tel, email, canale, sol, dal, al, ospiti, bambini, stato, totale, pagato, schedina, note)
    select e.key, r.* from jsonb_each(coalesce(p_mod -> 'pren', '{}')) e
    cross join lateral jsonb_to_record(case when e.value = 'null' then '{}' else e.value end) as r (nome text, paese text, tel text, email text, canale text, sol text, dal date, al date, ospiti int, bambini int, stato text, totale numeric, pagato numeric, schedina boolean, note text)
    where e.value <> 'null'
  on conflict (id) do update set nome = excluded.nome, paese = excluded.paese, tel = excluded.tel, email = excluded.email, canale = excluded.canale, sol = excluded.sol, dal = excluded.dal, al = excluded.al,
    ospiti = excluded.ospiti, bambini = excluded.bambini, stato = excluded.stato, totale = excluded.totale, pagato = excluded.pagato, schedina = excluded.schedina, note = excluded.note;
  -- Stesso controllo dei vincoli, ma con il nome di chi occupa le date.
  select b.nome into c from gestionale.prenotazioni a join gestionale.prenotazioni b on a.id <> b.id and a.dal < b.al and a.al > b.dal
    and (a.sol in ('app', 'due') or b.sol in ('app', 'due') or a.sol = b.sol)
    where p_mod -> 'pren' ? a.id and a.stato in ('confermata', 'chiuso') and b.stato in ('confermata', 'chiuso') limit 1;
  if c is not null then raise exception using errcode = '23P01', message = 'Date già occupate da ' || c; end if;

  delete from gestionale.faccende f using jsonb_each(coalesce(p_mod -> 'fare', '{}')) e where f.id = e.key and e.value = 'null';
  insert into gestionale.faccende (id, testo, chi, quando, fatto, pren, tipo)
    select e.key, r.* from jsonb_each(coalesce(p_mod -> 'fare', '{}')) e
    cross join lateral jsonb_to_record(case when e.value = 'null' then '{}' else e.value end) as r (testo text, chi text, quando date, fatto boolean, pren text, tipo text) where e.value <> 'null'
  on conflict (id) do update set testo = excluded.testo, chi = excluded.chi, quando = excluded.quando, fatto = excluded.fatto, pren = excluded.pren, tipo = excluded.tipo;

  delete from gestionale.spese s using jsonb_each(coalesce(p_mod -> 'spese', '{}')) e where s.id = e.key and e.value = 'null';
  insert into gestionale.spese (id, data, cat, descrizione, importo)
    select e.key, r.data, r.cat, r."desc", r.importo from jsonb_each(coalesce(p_mod -> 'spese', '{}')) e
    cross join lateral jsonb_to_record(case when e.value = 'null' then '{}' else e.value end) as r (data date, cat text, "desc" text, importo numeric) where e.value <> 'null'
  on conflict (id) do update set data = excluded.data, cat = excluded.cat, descrizione = excluded.descrizione, importo = excluded.importo;

  foreach g in array array['sito', 'imp', 'stato'] loop
    insert into gestionale.impostazioni select g, e.key, e.value from jsonb_each(coalesce(p_mod -> g, '{}')) e on conflict (gruppo, chiave) do update set valore = excluded.valore;
  end loop;
  if p_mod ? 'widget' then update gestionale.persone set widget = nullif(p_mod -> 'widget', 'null') where id = p_persona; end if;
  return public.g_leggi(p_persona);
end $$;

create function public.g_persona(p_utente uuid) returns jsonb language plpgsql set search_path = '' as $$
declare p gestionale.persone;
begin
  select * into p from gestionale.persone where utente = p_utente and attiva; if not found then return null; end if;
  if p.ultimo is null or p.ultimo < now() - interval '10 minutes' then update gestionale.persone set ultimo = now() where id = p.id; end if;
  return jsonb_build_object('id', p.id, 'nome', p.nome, 'email', p.email, 'ruolo', p.ruolo);
end $$;

create function public.g_persone() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'email', p.email, 'ruolo', p.ruolo, 'attiva', p.attiva, 'entrata', p.utente is not null, 'ultimo', p.ultimo, 'link', i.scade) order by p.creata), '[]')
  from gestionale.persone p left join gestionale.inviti i on i.persona = p.id and i.scade > now();
$$;

create function public.g_persona_nuova(p_nome text, p_email text, p_ruolo text) returns uuid language sql set search_path = '' as $$
  insert into gestionale.persone (nome, email, ruolo) values (p_nome, lower(p_email), p_ruolo) returning id;
$$;

-- Deve restare sempre almeno un amministratore che può entrare.
create function public.g_persona_cambia(p_id uuid, p_nome text, p_ruolo text, p_attiva boolean) returns void language plpgsql set search_path = '' as $$
begin
  perform 1 from gestionale.persone for update;
  update gestionale.persone set nome = p_nome, ruolo = p_ruolo, attiva = p_attiva where id = p_id;
  if not p_attiva then delete from gestionale.inviti where persona = p_id; end if;
  if not exists (select 1 from gestionale.persone where ruolo = 'amministratore' and attiva and utente is not null) then raise exception using errcode = 'P0001', message = 'Deve restare almeno un amministratore'; end if;
end $$;
create function public.g_persona_elimina(p_id uuid) returns uuid language plpgsql set search_path = '' as $$
declare u uuid;
begin
  perform 1 from gestionale.persone for update;
  delete from gestionale.persone where id = p_id returning utente into u;
  if not exists (select 1 from gestionale.persone where ruolo = 'amministratore' and attiva and utente is not null) then raise exception using errcode = 'P0001', message = 'Deve restare almeno un amministratore'; end if;
  return u;
end $$;

create function public.g_link(p_id uuid, p_impronta text, p_ore int) returns timestamptz language sql set search_path = '' as $$
  insert into gestionale.inviti select id, p_impronta, now() + make_interval(hours => p_ore) from gestionale.persone where id = p_id and attiva
  on conflict (persona) do update set impronta = excluded.impronta, scade = excluded.scade returning scade;
$$;
-- Serve leggere auth.users per riconoscere un accesso già creato con la stessa email.
create function public.g_invito(p_impronta text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nome', p.nome, 'email', p.email, 'utente', coalesce(p.utente, (select u.id from auth.users u where lower(u.email) = p.email)))
  from gestionale.inviti i join gestionale.persone p on p.id = i.persona where i.impronta = p_impronta and i.scade > now() and p.attiva;
$$;
create function public.g_invito_usa(p_impronta text, p_utente uuid) returns boolean language plpgsql set search_path = '' as $$
declare x uuid;
begin
  delete from gestionale.inviti where impronta = p_impronta and scade > now() returning persona into x; if x is null then return false; end if;
  update gestionale.persone set utente = p_utente where id = x; return true;
end $$;
create function public.g_battito() returns bigint language sql stable set search_path = '' as $$ select n from gestionale.revisione $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'g\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f); execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
