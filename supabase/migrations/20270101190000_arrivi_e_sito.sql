-- Check-in online degli ospiti, codici ufficiali dei luoghi e sito pubblicato dal gestionale.
-- I codici arrivano dalle tabelle pubbliche di Alloggiati Web (Supporto, Scarica tabelle) e servono nei file per Questura e Regione.
create table gestionale.luoghi (
  codice text primary key check (codice ~ '^\d{9}$'), nome text not null, prov text not null, fine date, stato boolean not null, cerca text not null
);
create index luoghi_cerca on gestionale.luoghi (cerca text_pattern_ops) where not stato;

-- I dati degli ospiti stanno fuori da g_dati: non viaggiano con il resto e non finiscono nelle copie giornaliere.
create table gestionale.arrivi (
  pren text primary key references gestionale.prenotazioni (id) on delete cascade,
  gettone text not null unique, ora text not null default '', motivo text not null default '', mezzo text not null default '',
  ospiti jsonb not null default '[]', inviato timestamptz
);
alter table gestionale.luoghi enable row level security;
alter table gestionale.arrivi enable row level security;
grant select, insert, update, delete on gestionale.luoghi, gestionale.arrivi to service_role;

create function gestionale.piano(t text) returns text language sql immutable set search_path = '' as $$
  select trim(regexp_replace(translate(upper(t), 'ÀÁÂÄÈÉÊËÌÍÎÏÒÓÔÖÙÚÛÜÇÑ', 'AAAAEEEEIIIIOOOOUUUUCN'), '[^A-Z0-9]+', ' ', 'g'))
$$;
grant execute on function gestionale.piano(text) to service_role;
-- Carica una tabella ufficiale: Codice,Descrizione,Provincia,DataFineVal
create function public.g_luoghi_importa(p_testo text, p_stato boolean) returns int language plpgsql set search_path = '' as $$
declare n int;
begin
  insert into gestionale.luoghi
    select m[1], trim(m[2]), m[3], to_date(nullif(m[4], ''), 'DD/MM/YYYY'), p_stato, gestionale.piano(m[2])
    from regexp_split_to_table(p_testo, E'\r?\n') r, regexp_match(r, '^(\d{9}),([^,]*),([A-Z]{2}),(\d\d/\d\d/\d{4})?') m where m is not null
  on conflict (codice) do update set nome = excluded.nome, prov = excluded.prov, fine = excluded.fine, cerca = excluded.cerca;
  get diagnostics n = row_count; return n;
end $$;
create function public.g_luoghi(p_cerca text) returns jsonb language sql stable set search_path = '' as $$
  with q as (select gestionale.piano(p_cerca) t)
  select coalesce(jsonb_agg(jsonb_build_object('c', codice, 'n', nome, 'p', prov, 'f', extract(year from fine)) order by (cerca <> t), (fine is not null), length(nome), nome), '[]')
  from (select l.*, q.t from gestionale.luoghi l, q where not l.stato and length(q.t) >= 2 and l.cerca like q.t || '%' order by (l.cerca <> q.t), (l.fine is not null), length(l.nome), l.nome limit 12) x;
$$;
create function public.g_stati() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('c', codice, 'n', nome) order by nome), '[]') from gestionale.luoghi where stato and fine is null;
$$;
create function public.g_luoghi_codici(p_codici jsonb) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(codice, jsonb_build_object('n', nome, 'p', prov, 's', stato, 'f', fine)), '{}') from gestionale.luoghi where codice in (select jsonb_array_elements_text(p_codici));
$$;

-- Il link personale di una prenotazione: nasce la prima volta che serve e resta quello.
create function public.g_arrivo_apri(p_pren text, p_gettone text) returns jsonb language plpgsql set search_path = '' as $$
begin
  insert into gestionale.arrivi (pren, gettone) select id, p_gettone from gestionale.prenotazioni where id = p_pren and stato = 'confermata' on conflict (pren) do nothing;
  return (select to_jsonb(a) || jsonb_build_object('nome', p.nome, 'dal', p.dal, 'al', p.al, 'sol', p.sol) from gestionale.arrivi a join gestionale.prenotazioni p on p.id = a.pren where a.pren = p_pren);
end $$;
-- Quello che vede chi apre il link: mai i dati già inviati.
create function public.g_arrivo(p_gettone text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('nome', split_part(p.nome, ' ', 1), 'sol', p.sol, 'dal', p.dal, 'al', p.al, 'ospiti', p.ospiti, 'inviati', jsonb_array_length(a.ospiti), 'chiuso', p.schedina)
  from gestionale.arrivi a join gestionale.prenotazioni p on p.id = a.pren
  where a.gettone = p_gettone and p.stato = 'confermata' and p.al >= (now() at time zone 'Europe/Rome')::date;
$$;
create function public.g_arrivo_invia(p_gettone text, p_ospiti jsonb, p_ora text, p_motivo text, p_mezzo text) returns boolean language plpgsql set search_path = '' as $$
begin
  update gestionale.arrivi a set ospiti = p_ospiti, ora = p_ora, motivo = p_motivo, mezzo = p_mezzo, inviato = now() from gestionale.prenotazioni p
    where a.gettone = p_gettone and p.id = a.pren and p.stato = 'confermata' and not p.schedina and p.al >= (now() at time zone 'Europe/Rome')::date;
  if not found then return false; end if;
  update gestionale.revisione set n = n + 1 where unica; return true;
end $$;
-- Arrivi di un mese, per il file della Regione
create function public.g_arrivi_mese(p_da date) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('pren', p.id, 'nome', p.nome, 'dal', p.dal, 'al', p.al, 'sol', p.sol, 'motivo', a.motivo, 'mezzo', a.mezzo, 'ospiti', coalesce(a.ospiti, '[]')) order by p.dal, p.id), '[]')
  from gestionale.prenotazioni p left join gestionale.arrivi a on a.pren = p.id where p.stato = 'confermata' and p.dal >= p_da and p.dal < p_da + interval '1 month';
$$;
-- I dati degli ospiti si cancellano 45 giorni dopo la partenza.
create function public.g_arrivi_pulizia() returns void language sql set search_path = '' as $$
  delete from gestionale.arrivi a using gestionale.prenotazioni p where p.id = a.pren and p.al < (now() at time zone 'Europe/Rome')::date - 45;
$$;

-- Sito: "sito" è la bozza, "online" quello che il sito pubblico mostra.
alter table gestionale.impostazioni drop constraint impostazioni_gruppo_check;
alter table gestionale.impostazioni add constraint impostazioni_gruppo_check check (gruppo in ('sito', 'online', 'imp', 'stato'));
create or replace function public.g_dati() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('v', 1,
    'pren', coalesce((select jsonb_agg((to_jsonb(p) - '{creata,calendario,sparita}'::text[]) || case when p.calendario is null then '{}' else '{"cal":true}' end::jsonb
      || case when exists (select 1 from gestionale.arrivi a where a.pren = p.id and a.inviato is not null) then '{"arr":true}' else '{}' end::jsonb order by p.creata, p.id) from gestionale.prenotazioni p), '[]'),
    'fare', coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(f)) order by f.quando, f.id) from gestionale.faccende f), '[]'),
    'spese', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'data', s.data, 'cat', s.cat, 'desc', s.descrizione, 'importo', s.importo) order by s.data, s.id) from gestionale.spese s), '[]'),
    'sito', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'sito'), '{}'),
    'online', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'online'), '{}'),
    'imp', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'imp'), '{}'),
    'stato', coalesce((select jsonb_object_agg(chiave, valore) from gestionale.impostazioni where gruppo = 'stato'), '{}'));
$$;
create function public.g_pubblica(p_persona uuid) returns jsonb language plpgsql set search_path = '' as $$
begin
  update gestionale.revisione set n = n + 1 where unica;
  insert into gestionale.impostazioni select 'online', chiave, valore from gestionale.impostazioni where gruppo = 'sito' on conflict (gruppo, chiave) do update set valore = excluded.valore;
  return public.g_leggi(p_persona);
end $$;
-- Per il sito pubblico: le foto diventano una sigla, il file si chiede a parte.
create function public.g_sito() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(chiave, case when coalesce(valore ->> 'foto', '') <> '' then jsonb_set(valore, '{foto}', to_jsonb(left(md5(valore ->> 'foto'), 10))) else valore end), '{}') from gestionale.impostazioni where gruppo = 'online';
$$;
create function public.g_sito_foto(p_pagina text) returns text language sql stable set search_path = '' as $$
  select valore ->> 'foto' from gestionale.impostazioni where gruppo = 'online' and chiave = p_pagina;
$$;
-- Le richieste dal sito usano i prezzi pubblicati, non la bozza.
create or replace function public.g_prezzi() returns jsonb language sql stable set search_path = '' as $$ select valore from gestionale.impostazioni where gruppo = 'online' and chiave = 'prezzi' $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'g\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f); execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
