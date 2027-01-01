-- Commissioni e altre voci dentro una spesa o un guadagno: [{"n": nome, "p": percentuale o null, "i": importo}]. "importo" resta la cifra finale.
alter table gestionale.spese add column voci jsonb not null default '[]' check (jsonb_typeof(voci) = 'array');
alter table gestionale.guadagni add column voci jsonb not null default '[]' check (jsonb_typeof(voci) = 'array');

-- Messaggi mandati agli ospiti dal gestionale: email partite davvero, WhatsApp aperti, saluti saltati. Spariscono con la prenotazione.
create table gestionale.messaggi (
  id uuid primary key default gen_random_uuid(), pren text not null references gestionale.prenotazioni on delete cascade,
  canale text not null check (canale in ('email', 'whatsapp', 'nessuno')), tipo text not null, oggetto text not null default '', testo text not null default '', importo numeric(10, 2), lingua text not null default 'it',
  esito text not null check (esito in ('invio', 'inviata', 'errore')), errore text, da text not null default '', quando timestamptz not null default now()
);
create index messaggi_pren on gestionale.messaggi (pren);
create index messaggi_quando on gestionale.messaggi (quando);
alter table gestionale.messaggi enable row level security;
grant select, insert, update, delete on gestionale.messaggi to service_role;
-- C'è una riga solo se i saluti automatici sono accesi. L'impronta è quella della chiave che conosce solo Netlify, che spedisce.
create table gestionale.posta_auto (unica boolean primary key default true check (unica), impronta text not null, dal date not null);
alter table gestionale.posta_auto enable row level security;
grant select, insert, update, delete on gestionale.posta_auto to service_role;

create or replace function public.g_dati() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('v', 1,
    'pren', coalesce((select jsonb_agg((to_jsonb(p) - '{creata,calendario,sparita}'::text[]) || case when p.calendario is null then '{}' else '{"cal":true}' end::jsonb
      || case when exists (select 1 from gestionale.arrivi a where a.pren = p.id and a.inviato is not null) then '{"arr":true}' else '{}' end::jsonb
      || coalesce((select jsonb_build_object('msg', jsonb_agg(jsonb_build_object('id', m.id, 'c', m.canale, 't', m.tipo, 'o', m.oggetto, 'e', m.esito, 'q', m.quando, 'da', m.da) order by m.quando)) from gestionale.messaggi m where m.pren = p.id having count(*) > 0), '{}') order by p.creata, p.id) from gestionale.prenotazioni p), '[]'),
    'fare', coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(f)) order by f.quando, f.id) from gestionale.faccende f), '[]'),
    'spese', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'data', s.data, 'cat', s.cat, 'desc', s.descrizione, 'importo', s.importo, 'voci', s.voci) order by s.data, s.id) from gestionale.spese s), '[]'),
    'guadagni', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'data', s.data, 'cat', s.cat, 'desc', s.descrizione, 'importo', s.importo, 'voci', s.voci) order by s.data, s.id) from gestionale.guadagni s), '[]'),
    'sito', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'sito'), '{}'),
    'online', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'online'), '{}'),
    'imp', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'imp'), '{}'),
    'stato', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'stato'), '{}'));
$$;

create or replace function public.g_salva(p_persona uuid, p_mod jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare c text; g text; oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  update gestionale.revisione set n = n + 1 where unica;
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
  insert into gestionale.spese (id, data, cat, descrizione, importo, voci)
    select e.key, r.data, r.cat, r."desc", r.importo, coalesce(r.voci, '[]') from jsonb_each(coalesce(p_mod -> 'spese', '{}')) e
    cross join lateral jsonb_to_record(case when e.value = 'null' then '{}' else e.value end) as r (data date, cat text, "desc" text, importo numeric, voci jsonb) where e.value <> 'null'
  on conflict (id) do update set data = excluded.data, cat = excluded.cat, descrizione = excluded.descrizione, importo = excluded.importo, voci = excluded.voci;

  delete from gestionale.guadagni s using jsonb_each(coalesce(p_mod -> 'guadagni', '{}')) e where s.id = e.key and e.value = 'null';
  insert into gestionale.guadagni (id, data, cat, descrizione, importo, voci)
    select e.key, r.data, r.cat, r."desc", r.importo, coalesce(r.voci, '[]') from jsonb_each(coalesce(p_mod -> 'guadagni', '{}')) e
    cross join lateral jsonb_to_record(case when e.value = 'null' then '{}' else e.value end) as r (data date, cat text, "desc" text, importo numeric, voci jsonb) where e.value <> 'null'
  on conflict (id) do update set data = excluded.data, cat = excluded.cat, descrizione = excluded.descrizione, importo = excluded.importo, voci = excluded.voci;

  foreach g in array array['sito', 'imp', 'stato'] loop
    insert into gestionale.impostazioni select g, e.key, e.value from jsonb_each(coalesce(p_mod -> g, '{}')) e on conflict (gruppo, chiave) do update set valore = excluded.valore;
  end loop;
  if p_mod ? 'widget' then update gestionale.persone set widget = nullif(p_mod -> 'widget', 'null') where id = p_persona; end if;
  return public.g_leggi(p_persona);
end $$;

create or replace function public.g_leggi(p_persona uuid, p_versione text default null) returns jsonb language sql stable set search_path = '' as $$
  select case when r.n::text = p_versione then jsonb_build_object('uguale', true) else
    jsonb_build_object('versione', r.n::text, 'stato', public.g_dati() || jsonb_build_object('widget', p.widget),
      'gente', (select jsonb_agg(nome order by creata) from gestionale.persone where attiva),
      'muse', (select count(*) from gestionale.muse_registro where esito = 'attesa' and quando > now() - interval '7 days'),
      'auto', (select dal from gestionale.posta_auto)) end
  from gestionale.revisione r, gestionale.persone p where p.id = p_persona;
$$;

create function public.g_email_imp() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(chiave, valore), '{}') from gestionale.impostazioni where gruppo = 'imp' and chiave in ('attivita', 'saluti');
$$;
-- Prima di spedire si scrive la riga, così un doppio tocco non manda due email uguali.
create function public.g_email_prepara(p_da text, p_pren text, p_tipo text, p_oggetto text, p_testo text, p_importo numeric, p_lingua text) returns jsonb language plpgsql set search_path = '' as $$
declare b gestionale.prenotazioni; n uuid;
begin
  select * into b from gestionale.prenotazioni where id = p_pren for update;
  if not found or b.stato = 'chiuso' then raise exception using errcode = 'P0001', message = 'Prenotazione non trovata.'; end if;
  if b.email !~ '^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$' then raise exception using errcode = 'P0001', message = 'Manca un''email valida: aggiungila con Modifica.'; end if;
  if exists (select 1 from gestionale.messaggi where pren = p_pren and canale = 'email' and tipo = p_tipo and esito <> 'errore' and quando > now() - interval '1 minute') then raise exception using errcode = 'P0001', message = 'Questa email è appena partita: aspetta un minuto prima di rimandarla.'; end if;
  if (select count(*) from gestionale.messaggi where canale = 'email' and quando > now() - interval '1 day') >= 200 then raise exception using errcode = 'P0001', message = 'Troppe email in un giorno: riprova domani.'; end if;
  insert into gestionale.messaggi (pren, canale, tipo, oggetto, testo, importo, lingua, esito, da) values (p_pren, 'email', p_tipo, p_oggetto, p_testo, p_importo, p_lingua, 'invio', p_da) returning id into n;
  return jsonb_build_object('id', n, 'pren', to_jsonb(b) - '{creata,calendario,sparita,note}'::text[], 'imp', public.g_email_imp());
end $$;
create function public.g_email_esito(p_id uuid, p_ok boolean, p_errore text, p_oggetto text default null, p_testo text default null) returns boolean language plpgsql set search_path = '' as $$
begin
  update gestionale.messaggi set esito = case when p_ok then 'inviata' else 'errore' end, errore = p_errore, oggetto = coalesce(p_oggetto, oggetto), testo = coalesce(p_testo, testo) where id = p_id and esito = 'invio' and quando > now() - interval '15 minutes';
  if not found then return false; end if;
  update gestionale.revisione set n = n + 1 where unica; return true;
end $$;
create function public.g_messaggio_segna(p_da text, p_pren text, p_canale text, p_tipo text, p_oggetto text, p_testo text) returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from gestionale.prenotazioni where id = p_pren and stato <> 'chiuso') then raise exception using errcode = 'P0001', message = 'Prenotazione non trovata.'; end if;
  if exists (select 1 from gestionale.messaggi where pren = p_pren and canale = p_canale and tipo = p_tipo and oggetto = p_oggetto and quando > now() - interval '5 minutes') then return; end if;
  insert into gestionale.messaggi (pren, canale, tipo, oggetto, testo, esito, da) values (p_pren, p_canale, p_tipo, p_oggetto, p_testo, 'inviata', p_da);
  update gestionale.revisione set n = n + 1 where unica;
end $$;
create function public.g_messaggio(p_id uuid) returns jsonb language sql stable set search_path = '' as $$ select to_jsonb(m) from gestionale.messaggi m where id = p_id $$;
-- Le email partite davvero restano nello storico; un WhatsApp aperto per sbaglio o un saluto saltato si può togliere
create function public.g_messaggio_togli(p_id uuid) returns void language plpgsql set search_path = '' as $$
begin
  delete from gestionale.messaggi where id = p_id and canale <> 'email'; if found then update gestionale.revisione set n = n + 1 where unica; end if;
end $$;
create function public.g_auto_metti(p_impronta text) returns void language plpgsql set search_path = '' as $$
begin
  if p_impronta is null then delete from gestionale.posta_auto where unica;
  else insert into gestionale.posta_auto (impronta, dal) values (p_impronta, (now() at time zone 'Europe/Rome')::date) on conflict (unica) do update set impronta = excluded.impronta; end if;
  update gestionale.revisione set n = n + 1 where unica;
end $$;
-- I saluti da mandare adesso: solo prenotazioni dirette con l'email, partite oggi o ieri, di giorno, una volta sola.
create function public.g_posta_coda(p_impronta text, p_adesso timestamptz default now()) returns jsonb language plpgsql set search_path = '' as $$
declare a gestionale.posta_auto; oggi date := (p_adesso at time zone 'Europe/Rome')::date; r jsonb;
begin
  select * into a from gestionale.posta_auto where impronta = p_impronta for update; if not found or extract(hour from p_adesso at time zone 'Europe/Rome') not between 11 and 20 then return '[]'; end if;
  with c as (select p.* from gestionale.prenotazioni p where p.stato = 'confermata' and p.calendario is null and p.canale not in ('airbnb', 'booking') and p.email ~ '^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$' and p.al between greatest(oggi - 1, a.dal) and oggi
      and not exists (select 1 from gestionale.messaggi m where m.pren = p.id and m.tipo = 'saluti' and m.esito <> 'errore') and (select count(*) from gestionale.messaggi m where m.pren = p.id and m.tipo = 'saluti') < 3 order by p.al, p.id limit 5),
    i as (insert into gestionale.messaggi (pren, canale, tipo, esito, da) select c.id, 'email', 'saluti', 'invio', 'Automatico' from c returning id, pren)
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'pren', to_jsonb(c) - '{creata,calendario,sparita,note}'::text[], 'imp', public.g_email_imp())), '[]') into r from i join c on c.id = i.pren;
  return r;
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'g\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f); execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
