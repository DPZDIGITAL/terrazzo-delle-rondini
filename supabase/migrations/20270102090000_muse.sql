-- Muse (l'assistente AI di Meta) collegato al gestionale: una chiave sola, che si può togliere, e il registro di quello che fa.
create table gestionale.muse_chiave (
  unica boolean primary key default true check (unica), impronta text not null, modo text not null check (modo in ('guarda', 'chiede', 'fa')), documenti boolean not null default false,
  persona uuid not null references gestionale.persone (id) on delete cascade, creata timestamptz not null default now(), usata timestamptz
);
-- "args" è quello che Muse ha chiesto; "prima" e "dopo" servono per tornare indietro.
create table gestionale.muse_registro (
  id uuid primary key default gen_random_uuid(), quando timestamptz not null default now(), strumento text not null,
  esito text not null check (esito in ('letto', 'attesa', 'prendo', 'fatto', 'rifiutato', 'errore', 'annullato')),
  testo text not null default '', args jsonb not null default '{}', prima jsonb, dopo jsonb, decisa_da text
);
create index muse_registro_quando on gestionale.muse_registro (quando desc);
create index muse_registro_attesa on gestionale.muse_registro (quando) where esito = 'attesa';
alter table gestionale.muse_chiave enable row level security;
alter table gestionale.muse_registro enable row level security;
grant select, insert, update, delete on gestionale.muse_chiave, gestionale.muse_registro to service_role;

-- Chi bussa con questa chiave. Vale finché la persona che l'ha creata è attiva; oltre 60 richieste al minuto si ferma.
create function public.g_muse_chi(p_impronta text) returns jsonb language plpgsql set search_path = '' as $$
declare r jsonb;
begin
  update gestionale.muse_chiave k set usata = now() from gestionale.persone p where k.impronta = p_impronta and p.id = k.persona and p.attiva
    returning jsonb_build_object('modo', k.modo, 'documenti', k.documenti, 'persona', k.persona) into r;
  if r is not null and (select count(*) from gestionale.muse_registro where quando > now() - interval '1 minute') >= 60 then raise exception using errcode = 'P0001', message = 'Troppe richieste insieme: riprova tra un minuto.'; end if;
  return r;
end $$;
-- Una riga del registro. La stessa proposta già in attesa non si ripete. Le righe restano 30 giorni.
create function public.g_muse_scrivi(p_strumento text, p_esito text, p_testo text, p_args jsonb, p_prima jsonb, p_dopo jsonb) returns uuid language plpgsql set search_path = '' as $$
declare r uuid;
begin
  delete from gestionale.muse_registro where quando < now() - interval '30 days';
  if p_esito = 'attesa' then
    update gestionale.revisione set n = n + 1 where unica; -- mette in fila anche due proposte uguali arrivate insieme
    select id into r from gestionale.muse_registro where esito = 'attesa' and strumento = p_strumento and args = p_args and quando > now() - interval '7 days'; if r is not null then return r; end if;
    if (select count(*) from gestionale.muse_registro where esito = 'attesa' and quando > now() - interval '7 days') >= 30 then raise exception using errcode = 'P0001', message = 'Ci sono già 30 proposte da approvare nel gestionale: prima vanno guardate quelle.'; end if;
  end if;
  insert into gestionale.muse_registro (strumento, esito, testo, args, prima, dopo) values (p_strumento, p_esito, p_testo, p_args, p_prima, p_dopo) returning id into r; return r;
end $$;
-- Prende una riga per lavorarci: due persone che toccano Approva insieme non la eseguono due volte.
create function public.g_muse_prendi(p_id uuid, p_esito text) returns jsonb language sql set search_path = '' as $$
  update gestionale.muse_registro set esito = 'prendo' where id = p_id and esito = p_esito and (esito <> 'attesa' or quando > now() - interval '7 days') returning to_jsonb(muse_registro);
$$;
create function public.g_muse_chiudi(p_id uuid, p_esito text, p_testo text, p_da text, p_prima jsonb, p_dopo jsonb) returns void language plpgsql set search_path = '' as $$
begin
  update gestionale.muse_registro set esito = p_esito, testo = coalesce(p_testo, testo), decisa_da = p_da, prima = coalesce(p_prima, prima), dopo = coalesce(p_dopo, dopo) where id = p_id;
  update gestionale.revisione set n = n + 1 where unica;
end $$;
-- Quello che si vede nelle impostazioni
create function public.g_muse() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'chiave', (select jsonb_build_object('modo', modo, 'documenti', documenti, 'creata', creata, 'usata', usata) from gestionale.muse_chiave),
    'attesa', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'quando', quando, 'testo', testo) order by quando) from gestionale.muse_registro where esito = 'attesa' and quando > now() - interval '7 days'), '[]'),
    'registro', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'quando', quando, 'esito', esito, 'testo', testo, 'da', decisa_da, 'torna', dopo is not null) order by quando desc) from (select * from gestionale.muse_registro where esito <> 'attesa' order by quando desc limit 40) x), '[]'));
$$;
create function public.g_muse_stato(p_id uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('esito', case when esito = 'attesa' and quando <= now() - interval '7 days' then 'scaduta' else esito end, 'testo', testo) from gestionale.muse_registro where id = p_id and esito <> 'letto';
$$;
-- Con p_impronta nasce una chiave nuova e la vecchia smette di valere; senza, cambiano solo i permessi.
create function public.g_muse_salva(p_persona uuid, p_impronta text, p_modo text, p_documenti boolean) returns void language plpgsql set search_path = '' as $$
begin
  if p_impronta is null then update gestionale.muse_chiave set modo = p_modo, documenti = p_documenti where unica;
  else insert into gestionale.muse_chiave (impronta, modo, documenti, persona) values (p_impronta, p_modo, p_documenti, p_persona)
    on conflict (unica) do update set impronta = excluded.impronta, modo = excluded.modo, documenti = excluded.documenti, persona = excluded.persona, creata = now(), usata = null; end if;
end $$;
create function public.g_muse_togli() returns void language plpgsql set search_path = '' as $$
begin
  delete from gestionale.muse_chiave where unica; update gestionale.muse_registro set esito = 'rifiutato' where esito = 'attesa'; update gestionale.revisione set n = n + 1 where unica;
end $$;

-- Chi apre il gestionale vede subito quante proposte aspettano
create or replace function public.g_leggi(p_persona uuid, p_versione text default null) returns jsonb language sql stable set search_path = '' as $$
  select case when r.n::text = p_versione then jsonb_build_object('uguale', true) else
    jsonb_build_object('versione', r.n::text, 'stato', public.g_dati() || jsonb_build_object('widget', p.widget),
      'gente', (select jsonb_agg(nome order by creata) from gestionale.persone where attiva),
      'muse', (select count(*) from gestionale.muse_registro where esito = 'attesa' and quando > now() - interval '7 days')) end
  from gestionale.revisione r, gestionale.persone p where p.id = p_persona;
$$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'g\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f); execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
