-- Canali a scelta, calendari collegati (Airbnb, Booking, telefono), richieste dal modulo del sito e documenti dell'attività.
alter table gestionale.prenotazioni drop constraint prenotazioni_canale_check;
alter table gestionale.prenotazioni add constraint prenotazioni_canale_check check (canale ~ '^([a-z][a-z0-9]{2,19})?$');

create table gestionale.calendari (
  id uuid primary key default gen_random_uuid(),
  canale text not null check (canale ~ '^[a-z][a-z0-9]{2,19}$'), sol text not null check (sol in ('app', 'due', 'nido', 'volo')),
  url text not null default '',           -- da leggere; vuoto = si pubblica soltanto
  gettone text not null unique,           -- parte segreta del link che diamo noi
  tentativo timestamptz, riuscito timestamptz, errore text not null default '', trovati int not null default 0, creato timestamptz not null default now(),
  unique (canale, sol)
);
-- Le prenotazioni lette da un calendario ricordano da quale; "sparita" = annullata da noi perché il portale non la mostra più.
alter table gestionale.prenotazioni add column calendario uuid references gestionale.calendari (id) on delete set null, add column sparita boolean not null default false;
create index prenotazioni_calendario on gestionale.prenotazioni (calendario) where calendario is not null;
create table gestionale.documenti (
  id uuid primary key default gen_random_uuid(), nome text not null check (nome <> ''), tipo text not null, scade date,
  file text not null unique, mime text not null, misura int not null, caricato timestamptz not null default now()
);
alter table gestionale.calendari enable row level security;
alter table gestionale.documenti enable row level security;
grant select, insert, update, delete on gestionale.calendari, gestionale.documenti to service_role;

create function gestionale.tocca(a text, b text) returns boolean language sql immutable set search_path = '' as $$ select a in ('app', 'due') or b in ('app', 'due') or a = b $$;
grant execute on function gestionale.tocca(text, text) to service_role;

create or replace function public.g_dati() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('v', 1,
    'pren', coalesce((select jsonb_agg((to_jsonb(p) - '{creata,calendario,sparita}'::text[]) || case when p.calendario is null then '{}' else '{"cal":true}' end::jsonb order by p.creata, p.id) from gestionale.prenotazioni p), '[]'),
    'fare', coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(f)) order by f.quando, f.id) from gestionale.faccende f), '[]'),
    'spese', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'data', s.data, 'cat', s.cat, 'desc', s.descrizione, 'importo', s.importo) order by s.data, s.id) from gestionale.spese s), '[]'),
    'sito', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'sito'), '{}'),
    'imp', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'imp'), '{}'),
    'stato', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'stato'), '{}'));
$$;

create function public.g_calendari() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(c) - 'creato' order by c.creato), '[]') from gestionale.calendari c;
$$;
create function public.g_calendario_salva(p_id uuid, p_canale text, p_sol text, p_url text, p_gettone text) returns uuid language plpgsql set search_path = '' as $$
declare x uuid;
begin
  if p_id is null then insert into gestionale.calendari (canale, sol, url, gettone) values (p_canale, p_sol, p_url, p_gettone) returning id into x;
  else update gestionale.calendari set canale = p_canale, sol = p_sol, url = p_url, gettone = coalesce(p_gettone, gettone), tentativo = case when url = p_url then tentativo end, errore = '' where id = p_id returning id into x; end if;
  return x;
exception when unique_violation then raise exception using errcode = 'P0001', message = 'C''è già un calendario di questo canale per questa soluzione';
end $$;
create function public.g_calendario_elimina(p_id uuid) returns void language sql set search_path = '' as $$ delete from gestionale.calendari where id = p_id $$;
-- Prenota il turno di lettura, così due chiamate insieme non leggono lo stesso calendario.
create function public.g_calendari_turno(p_id uuid default null) returns jsonb language sql set search_path = '' as $$
  with t as (update gestionale.calendari set tentativo = now() where url <> '' and case when p_id is null then tentativo is null or tentativo < now() - interval '14 minutes' else id = p_id end returning id, canale, url)
  select coalesce(jsonb_agg(to_jsonb(t)), '[]') from t;
$$;
create function public.g_calendario_errore(p_id uuid, p_errore text) returns void language sql set search_path = '' as $$ update gestionale.calendari set errore = p_errore where id = p_id $$;

-- Mette in archivio gli eventi letti: [{uid, dal, al, tipo}]. "reale" è una prenotazione, "blocco" una chiusura,
-- "incerto" quando il portale usa la stessa scritta per entrambe (Booking).
create function public.g_calendario_importa(p_id uuid, p_eventi jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare
  cal gestionale.calendari; oggi date := (now() at time zone 'Europe/Rome')::date; portale text; e jsonb; k jsonb; r gestionale.prenotazioni;
  voluti jsonb := '[]'; feed text[]; ids text[] := '{}'; x text; d date; inizio date; occupate int; notti int; nuovo text; dove text;
  nuove int := 0; cambiate int := 0; tolte int := 0; gia int := 0; doppie int := 0;
begin
  perform 1 from gestionale.revisione where unica for update;
  select * into cal from gestionale.calendari where id = p_id; if not found then return null; end if;
  select coalesce((select c ->> 'nome' from gestionale.impostazioni i, jsonb_array_elements(i.valore) c where i.gruppo = 'imp' and i.chiave = 'canali' and c ->> 'id' = cal.canale), initcap(cal.canale)) into portale;
  dove := case cal.sol when 'app' then 'Appartamento' when 'nido' then 'Stanza Nido' when 'volo' then 'Stanza Volo' else 'Nido e Volo' end;
  -- Un calendario che si svuota di colpo di solito è un guasto del portale: meglio non cancellare nulla.
  if jsonb_array_length(p_eventi) = 0 and (select count(*) from gestionale.prenotazioni where calendario = p_id and dal > oggi and stato in ('confermata', 'richiesta')) > 1 then
    raise exception using errcode = 'P0001', message = 'Il calendario è arrivato vuoto: per sicurezza non ho tolto le prenotazioni';
  end if;
  select coalesce(array_agg('x' || substr(md5(p_id || (v ->> 'uid')), 1, 24)), '{}') into feed from jsonb_array_elements(p_eventi) v;

  for e in select v from jsonb_array_elements(p_eventi) v where (v ->> 'al')::date > oggi order by v ->> 'dal' loop
    x := 'x' || substr(md5(p_id || (e ->> 'uid')), 1, 24); notti := (e ->> 'al')::date - (e ->> 'dal')::date;
    select count(*) into occupate from generate_series((e ->> 'dal')::date, (e ->> 'al')::date - 1, interval '1 day') g where exists (
      select 1 from gestionale.prenotazioni p where p.calendario is distinct from p_id and p.stato in ('confermata', 'chiuso') and gestionale.tocca(p.sol, cal.sol) and p.dal <= g::date and p.al > g::date);
    if e ->> 'tipo' = 'reale' or (e ->> 'tipo' = 'incerto' and occupate = 0 and notti <= 30) then
      -- Alcuni portali cambiano il codice dell'evento: si riconosce anche dalle date
      if not exists (select 1 from gestionale.prenotazioni where id = x) then
        x := coalesce((select id from gestionale.prenotazioni where calendario = p_id and dal = (e ->> 'dal')::date and al = (e ->> 'al')::date and stato <> 'chiuso' and not id = any (feed) limit 1), x);
      end if;
      if not x = any (ids) then voluti := voluti || jsonb_build_object('id', x, 'dal', e -> 'dal', 'al', e -> 'al', 'reale', true); ids := ids || x; end if;
    elsif occupate = notti then gia := gia + 1; -- è l'eco di date che abbiamo già
    else -- chiusura: si tengono solo le notti ancora libere
      inizio := null;
      for d in select g::date from generate_series((e ->> 'dal')::date, (e ->> 'al')::date, interval '1 day') g loop
        if d < (e ->> 'al')::date and not exists (select 1 from gestionale.prenotazioni p where p.calendario is distinct from p_id and p.stato in ('confermata', 'chiuso') and gestionale.tocca(p.sol, cal.sol) and p.dal <= d and p.al > d) then inizio := coalesce(inizio, d);
        elsif inizio is not null then
          x := 'x' || substr(md5(p_id || (e ->> 'uid') || inizio), 1, 24);
          if not x = any (ids) then voluti := voluti || jsonb_build_object('id', x, 'dal', inizio, 'al', d, 'reale', false); ids := ids || x; end if; inizio := null;
        end if;
      end loop;
    end if;
  end loop;

  for r in select * from gestionale.prenotazioni where calendario = p_id and not id = any (ids) and ((stato = 'chiuso' and al > oggi) or (stato in ('confermata', 'richiesta') and dal > oggi)) loop
    if r.stato = 'chiuso' then delete from gestionale.prenotazioni where id = r.id; else update gestionale.prenotazioni set stato = 'annullata', sparita = true where id = r.id; end if;
    delete from gestionale.faccende where pren = r.id and not fatto; tolte := tolte + 1;
  end loop;

  for k in select v from jsonb_array_elements(voluti) v loop
    select * into r from gestionale.prenotazioni where id = k ->> 'id';
    if r.id is not null and r.stato = 'annullata' and not r.sparita then continue; end if; -- annullata a mano: resta così
    nuovo := case when exists (select 1 from gestionale.prenotazioni p where p.id <> k ->> 'id' and p.stato in ('confermata', 'chiuso') and gestionale.tocca(p.sol, cal.sol) and p.dal < (k ->> 'al')::date and p.al > (k ->> 'dal')::date)
      then 'richiesta' when (k ->> 'reale')::boolean then 'confermata' else 'chiuso' end;
    if nuovo = 'richiesta' then if not (k ->> 'reale')::boolean then continue; end if; doppie := doppie + 1; end if;
    if r.id is null then
      insert into gestionale.prenotazioni (id, nome, canale, sol, dal, al, ospiti, stato, calendario)
        values (k ->> 'id', case when nuovo = 'chiuso' then 'Chiuso su ' || portale else 'Ospite ' || portale end, case when nuovo = 'chiuso' then '' else cal.canale end, cal.sol, (k ->> 'dal')::date, (k ->> 'al')::date, case when nuovo = 'chiuso' then 0 else 2 end, nuovo, p_id);
      nuove := nuove + 1;
    elsif (r.dal, r.al, r.sol, r.stato) is distinct from ((k ->> 'dal')::date, (k ->> 'al')::date, cal.sol, nuovo) then
      update gestionale.prenotazioni set dal = (k ->> 'dal')::date, al = (k ->> 'al')::date, sol = cal.sol, stato = nuovo, sparita = false where id = r.id; cambiate := cambiate + 1;
    else continue; end if;
    -- Le cose da fare del soggiorno, con codici fissi: se cambiano le date si spostano
    if nuovo = 'confermata' and not exists (select 1 from gestionale.faccende f where f.pren = k ->> 'id' and f.id not in (select 'x' || substr(md5((k ->> 'id') || n), 1, 24) from unnest(array['a', 'b', 'c']) n)) then
      insert into gestionale.faccende (id, testo, chi, quando, pren, tipo) values
        ('x' || substr(md5((k ->> 'id') || 'a'), 1, 24), 'Preparare ' || dove || ' per ospite ' || portale, 'Graziella', (k ->> 'dal')::date, k ->> 'id', null),
        ('x' || substr(md5((k ->> 'id') || 'b'), 1, 24), 'Inviare i documenti dell''ospite ' || portale || ' alla Questura', 'Alex', (k ->> 'dal')::date, k ->> 'id', 'schedina'),
        ('x' || substr(md5((k ->> 'id') || 'c'), 1, 24), 'Pulire ' || dove || ' dopo ospite ' || portale, 'Graziella', (k ->> 'al')::date, k ->> 'id', null)
      on conflict (id) do update set quando = excluded.quando where not gestionale.faccende.fatto;
    end if;
  end loop;
  if nuove + cambiate + tolte > 0 then update gestionale.revisione set n = n + 1 where unica; end if;
  update gestionale.calendari set riuscito = now(), errore = '', trovati = jsonb_array_length(voluti) where id = p_id;
  return jsonb_build_object('nuove', nuove, 'cambiate', cambiate, 'tolte', tolte, 'gia', gia, 'doppie', doppie);
end $$;

-- Quello che pubblichiamo noi. A un portale si danno solo date occupate, senza le sue (altrimenti si bloccherebbe da solo). L'agenda è per i proprietari e ha i nomi.
create function public.g_uscita(p_gettone text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('canale', c.canale, 'sol', c.sol,
    'pren', coalesce((select jsonb_agg(case when c.canale = 'agenda' then jsonb_build_object('id', p.id, 'dal', p.dal, 'al', p.al, 'nome', p.nome, 'sol', p.sol, 'ospiti', p.ospiti, 'tel', p.tel, 'chiuso', p.stato = 'chiuso') else jsonb_build_object('id', p.id, 'dal', p.dal, 'al', p.al) end order by p.dal)
      from gestionale.prenotazioni p where p.stato in ('confermata', 'chiuso') and p.al >= current_date - 30 and (c.canale = 'agenda' or (gestionale.tocca(p.sol, c.sol) and p.calendario is distinct from c.id))), '[]'),
    'fare', case when c.canale = 'agenda' then coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'testo', f.testo, 'chi', f.chi, 'quando', f.quando) order by f.quando) from gestionale.faccende f where not f.fatto and f.quando >= current_date - 30), '[]') else '[]' end)
  from gestionale.calendari c where c.gettone = p_gettone;
$$;

-- Richiesta dal modulo pubblico: entra solo "da confermare", con un limite contro chi ne manda a raffica.
create function public.g_richiesta(p_id text, p jsonb) returns boolean language plpgsql set search_path = '' as $$
begin
  update gestionale.revisione set n = n + 1 where unica;
  if (select count(*) from gestionale.prenotazioni where stato = 'richiesta' and canale = 'sito' and creata > now() - interval '1 hour') >= 15 then raise exception using errcode = 'P0001', message = 'Troppe richieste: riprova più tardi'; end if;
  if exists (select 1 from gestionale.prenotazioni where canale = 'sito' and email = p ->> 'email' and dal = (p ->> 'dal')::date and al = (p ->> 'al')::date and sol = p ->> 'sol' and creata > now() - interval '1 day') then return false; end if;
  insert into gestionale.prenotazioni (id, nome, tel, email, canale, sol, dal, al, ospiti, bambini, stato, totale, note)
    values (p_id, p ->> 'nome', p ->> 'tel', p ->> 'email', 'sito', p ->> 'sol', (p ->> 'dal')::date, (p ->> 'al')::date, (p ->> 'ospiti')::int, (p ->> 'bambini')::int, 'richiesta', (p ->> 'totale')::numeric, p ->> 'note');
  return true;
end $$;
create function public.g_prezzi() returns jsonb language sql stable set search_path = '' as $$ select (select valore from gestionale.impostazioni where gruppo = 'sito' and chiave = 'prezzi') $$;

create function public.g_documenti() returns jsonb language sql stable set search_path = '' as $$ select coalesce(jsonb_agg(to_jsonb(d) - 'file' order by d.scade nulls last, d.nome), '[]') from gestionale.documenti d $$;
create function public.g_documento_nuovo(p_nome text, p_tipo text, p_scade date, p_file text, p_mime text, p_misura int) returns uuid language sql set search_path = '' as $$
  insert into gestionale.documenti (nome, tipo, scade, file, mime, misura) values (p_nome, p_tipo, p_scade, p_file, p_mime, p_misura) returning id;
$$;
create function public.g_documento_file(p_id uuid) returns text language sql stable set search_path = '' as $$ select file from gestionale.documenti where id = p_id $$;
create function public.g_documento_elimina(p_id uuid) returns void language sql set search_path = '' as $$ delete from gestionale.documenti where id = p_id $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'g\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f); execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- Solo su Supabase: archivio privato per i documenti e lettura dei calendari ogni 20 minuti. Il Postgres delle prove non li ha.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('documenti', 'documenti', false, 4194304, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']) on conflict (id) do nothing;
  end if;
  if (select count(*) from pg_available_extensions where name in ('pg_cron', 'pg_net')) = 2 then
    create extension if not exists pg_cron; create extension if not exists pg_net;
    perform cron.schedule('gestionale-calendari', '*/20 * * * *', $c$ select net.http_post(url := 'https://zpaemtdifpvqjifncfcd.supabase.co/functions/v1/gestionale', headers := '{"content-type":"application/json"}'::jsonb, body := '{"azione":"battito"}'::jsonb, timeout_milliseconds := 50000) $c$);
    perform cron.schedule('gestionale-pulizia', '15 3 * * *', $c$ delete from cron.job_run_details where end_time < now() - interval '3 days' $c$);
  end if;
end $$;
