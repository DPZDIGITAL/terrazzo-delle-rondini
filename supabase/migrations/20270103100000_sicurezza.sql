-- Sicurezza dell'entrata: limite ai tentativi, dispositivi conosciuti, registro degli accessi e avvisi per email.
-- Un dispositivo è conosciuto se ha già fatto entrare quella persona: nel browser sta un codice segreto, qui solo la sua impronta.
create table gestionale.dispositivi (
  id uuid primary key default gen_random_uuid(), persona uuid not null references gestionale.persone (id) on delete cascade,
  impronta text not null, nome text not null default '', creato timestamptz not null default now(), usato timestamptz not null default now(), unique (persona, impronta)
);
-- "chiave" è l'impronta dell'email scritta: chi sbaglia casella non lascia qui quello che ha digitato
create table gestionale.tentativi (
  id uuid primary key default gen_random_uuid(), quando timestamptz not null default now(), chiave text not null, dispositivo uuid references gestionale.dispositivi (id) on delete cascade
);
create index tentativi_quando on gestionale.tentativi (quando);
create table gestionale.accessi (
  id uuid primary key default gen_random_uuid(), quando timestamptz not null default now(), persona uuid not null references gestionale.persone (id) on delete cascade,
  tipo text not null check (tipo in ('entrata', 'nuovo', 'gia', 'codice', 'bloccato', 'password', 'uscite', 'link', 'persona', 'muse')), dispositivo text not null default '', ip text not null default ''
);
create index accessi_persona on gestionale.accessi (persona, quando desc);
create index accessi_quando on gestionale.accessi (quando desc);
-- Il codice per entrare da un dispositivo nuovo: vale dieci minuti, cinque prove, e solo sul browser che l'ha chiesto
create table gestionale.codici (
  persona uuid not null references gestionale.persone (id) on delete cascade, dispositivo text not null, codice text not null, prove int not null default 0, creato timestamptz not null default now(), primary key (persona, dispositivo)
);
-- Un avviso da spedire. Il suo codice, casuale, lo conosce solo chi deve spedirlo.
create table gestionale.avvisi (
  id uuid primary key default gen_random_uuid(), persona uuid not null references gestionale.persone (id) on delete cascade, accesso uuid not null references gestionale.accessi (id) on delete cascade,
  prese int not null default 0, preso timestamptz, inviato timestamptz
);
create index avvisi_persona on gestionale.avvisi (persona);
create index avvisi_accesso on gestionale.avvisi (accesso);
-- Risposte automatiche del modulo del sito: quante ne sono partite, per non farle usare a chi vuole mandare posta ad altri
create table gestionale.risposte (quando timestamptz not null default now(), chiave text not null);
create index risposte_quando on gestionale.risposte (quando);
alter table gestionale.dispositivi enable row level security;
alter table gestionale.tentativi enable row level security;
alter table gestionale.accessi enable row level security;
alter table gestionale.codici enable row level security;
alter table gestionale.avvisi enable row level security;
alter table gestionale.risposte enable row level security;
grant select, insert, update, delete on gestionale.dispositivi, gestionale.tentativi, gestionale.accessi, gestionale.codici, gestionale.avvisi, gestionale.risposte to service_role;

-- Scrive nel registro e prepara gli avvisi: a p_a, e con p_capi a tutti gli amministratori. Restituisce i codici degli avvisi.
create function public.g_evento(p_persona uuid, p_tipo text, p_dispositivo text, p_ip text, p_a uuid default null, p_capi boolean default false) returns jsonb language plpgsql set search_path = '' as $$
declare x uuid; r jsonb;
begin
  insert into gestionale.accessi (persona, tipo, dispositivo, ip) values (p_persona, p_tipo, p_dispositivo, p_ip) returning id into x;
  with n as (insert into gestionale.avvisi (persona, accesso) select p.id, x from gestionale.persone p where p.utente is not null and p.attiva and (p.id = p_a or (p_capi and p.ruolo = 'amministratore')) returning id)
  select coalesce(jsonb_agg(id), '[]') into r from n; return r;
end $$;

-- Prima di controllare la password si segna il tentativo, così anche cento richieste insieme si contano tutte.
-- Chi prova a caso blocca solo i dispositivi sconosciuti: quelli già usati hanno un conto loro e continuano a entrare.
create function public.g_tentativo(p_email text, p_chiave text, p_noto text, p_dispositivo text, p_ip text) returns jsonb language plpgsql set search_path = '' as $$
declare d uuid; chi uuid; x uuid; fermo boolean; avvisi jsonb := '[]';
begin
  perform pg_advisory_xact_lock(730115);
  delete from gestionale.tentativi where quando < now() - interval '1 day';
  select p.id into chi from gestionale.persone p where p.email = p_email and p.attiva and p.utente is not null;
  select v.id into d from gestionale.dispositivi v where v.persona = chi and v.impronta = p_noto;
  if d is not null then select count(*) >= 10 into fermo from gestionale.tentativi where dispositivo = d and quando > now() - interval '15 minutes';
  else select count(*) filter (where chiave = p_chiave and quando > now() - interval '15 minutes') >= 8 or count(*) filter (where chiave = p_chiave) >= 30 or count(*) filter (where quando > now() - interval '15 minutes') >= 60
    into fermo from gestionale.tentativi where dispositivo is null; end if;
  if fermo then
    if chi is not null and not exists (select 1 from gestionale.accessi where persona = chi and tipo = 'bloccato' and quando > now() - interval '1 day') then avvisi := public.g_evento(chi, 'bloccato', p_dispositivo, p_ip, chi); end if;
    return jsonb_build_object('fermo', true, 'avvisi', avvisi);
  end if;
  insert into gestionale.tentativi (chiave, dispositivo) values (p_chiave, d) returning id into x; return jsonb_build_object('id', x);
end $$;
-- Password giusta (o servizio guasto): il tentativo non conta
create function public.g_tentativo_togli(p_id uuid) returns void language sql set search_path = '' as $$ delete from gestionale.tentativi where id = p_id $$;

-- Password giusta da un dispositivo nuovo: nasce un codice. Al massimo uno al minuto, cinque all'ora e quindici al giorno per persona.
create function public.g_conosciuto(p_persona uuid, p_impronta text) returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from gestionale.dispositivi where persona = p_persona and impronta = p_impronta) $$;
create function public.g_codice(p_persona uuid, p_impronta text, p_codice text, p_dispositivo text, p_ip text) returns jsonb language plpgsql set search_path = '' as $$
begin
  perform 1 from gestionale.persone where id = p_persona for update;
  delete from gestionale.codici where creato < now() - interval '10 minutes';
  if exists (select 1 from gestionale.codici where persona = p_persona and dispositivo = p_impronta and creato > now() - interval '1 minute') then return jsonb_build_object('appena', true); end if;
  if (select count(*) >= 15 or count(*) filter (where quando > now() - interval '1 hour') >= 5 from gestionale.accessi where persona = p_persona and tipo = 'codice' and quando > now() - interval '1 day') then return jsonb_build_object('fermo', true); end if;
  insert into gestionale.codici (persona, dispositivo, codice) values (p_persona, p_impronta, p_codice) on conflict (persona, dispositivo) do update set codice = excluded.codice, prove = 0, creato = now();
  return jsonb_build_object('avviso', public.g_evento(p_persona, 'codice', p_dispositivo, p_ip, p_persona) -> 0);
end $$;
create function public.g_codice_prova(p_persona uuid, p_impronta text, p_codice text) returns text language plpgsql set search_path = '' as $$
declare c gestionale.codici;
begin
  update gestionale.codici set prove = prove + 1 where persona = p_persona and dispositivo = p_impronta and prove < 5 and creato > now() - interval '10 minutes' returning * into c;
  if c.persona is null then return 'scaduto'; end if;
  if c.codice <> p_codice then return 'no'; end if;
  delete from gestionale.codici where persona = p_persona and dispositivo = p_impronta; return 'ok';
end $$;
-- L'email non è partita: se ne può chiedere subito un altro
create function public.g_codice_togli(p_persona uuid, p_impronta text) returns void language sql set search_path = '' as $$ delete from gestionale.codici where persona = p_persona and dispositivo = p_impronta $$;

-- Qualcuno è entrato. p_tipo: 'entrata' con la password, 'gia' per una sessione che era già aperta prima di questo registro.
create function public.g_ingresso(p_persona uuid, p_impronta text, p_tipo text, p_dispositivo text, p_ip text) returns void language plpgsql set search_path = '' as $$
begin
  delete from gestionale.accessi where quando < now() - interval '90 days'; delete from gestionale.dispositivi where usato < now() - interval '400 days';
  update gestionale.dispositivi set usato = now(), nome = p_dispositivo where persona = p_persona and impronta = p_impronta;
  if found then perform public.g_evento(p_persona, 'entrata', p_dispositivo, p_ip);
  else
    insert into gestionale.dispositivi (persona, impronta, nome) values (p_persona, p_impronta, p_dispositivo) on conflict do nothing;
    perform public.g_evento(p_persona, case when p_tipo = 'gia' then 'gia' else 'nuovo' end, p_dispositivo, p_ip);
  end if;
end $$;
-- Le sessioni nate prima di questo controllo restano valide; quelle nate dopo devono venire da un dispositivo conosciuto.
create table gestionale.controllo_dal (unica boolean primary key default true check (unica), quando timestamptz not null default now());
insert into gestionale.controllo_dal default values;
alter table gestionale.controllo_dal enable row level security;
grant select on gestionale.controllo_dal to service_role;
create function public.g_sessione_prima(p_sessione uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.sessions s, gestionale.controllo_dal c where s.id = p_sessione and s.created_at < c.quando);
$$;
-- Dopo un cambio di password o "esci dagli altri dispositivi": si ricorda solo quello in uso
create function public.g_dispositivi_solo(p_persona uuid, p_impronta text, p_nome text) returns void language plpgsql set search_path = '' as $$
begin
  delete from gestionale.dispositivi where persona = p_persona and impronta <> p_impronta;
  insert into gestionale.dispositivi (persona, impronta, nome) values (p_persona, p_impronta, p_nome) on conflict (persona, impronta) do update set usato = now();
end $$;
create function public.g_accessi(p_persona uuid, p_tutti boolean) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('quando', quando, 'tipo', tipo, 'dispositivo', dispositivo, 'ip', ip, 'nome', nome, 'io', persona = p_persona) order by quando desc), '[]')
  from (select a.*, p.nome from gestionale.accessi a join gestionale.persone p on p.id = a.persona where a.persona = p_persona or p_tutti order by a.quando desc limit 30) x;
$$;

-- Avvisi: chi spedisce prende il contenuto con il codice, al massimo tre volte e mai dopo un giorno
create function public.g_avviso_prendi(p_id uuid) returns jsonb language sql set search_path = '' as $$
  with v as (update gestionale.avvisi a set prese = a.prese + 1, preso = now() from gestionale.accessi c where a.id = p_id and c.id = a.accesso and a.inviato is null and a.prese < 3 and (a.preso is null or a.preso < now() - interval '10 minutes') and c.quando > now() - interval '1 day' returning a.persona, c.persona as chi, c.tipo, c.quando, c.dispositivo, c.ip)
  select jsonb_build_object('email', p.email, 'nome', p.nome, 'chi', q.nome, 'io', p.id = q.id, 'tipo', v.tipo, 'quando', v.quando, 'dispositivo', v.dispositivo, 'ip', v.ip) from v join gestionale.persone p on p.id = v.persona and p.attiva join gestionale.persone q on q.id = v.chi;
$$;
create function public.g_avviso_inviato(p_id uuid) returns void language sql set search_path = '' as $$ update gestionale.avvisi set inviato = now() where id = p_id and prese > 0 and inviato is null $$;
create function public.g_avvisi_fermi() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(a.id), '[]') from gestionale.avvisi a join gestionale.accessi c on c.id = a.accesso where c.tipo <> 'codice' and a.inviato is null and a.prese < 3 and coalesce(a.preso, c.quando) < now() - interval '10 minutes' and c.quando > now() - interval '1 day';
$$;

-- Si può mandare la risposta automatica a questo indirizzo? Due al giorno per indirizzo, quaranta in tutto.
create function public.g_risposta(p_chiave text) returns boolean language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(730116); delete from gestionale.risposte where quando < now() - interval '1 day';
  if (select count(*) >= 40 or count(*) filter (where chiave = p_chiave) >= 2 from gestionale.risposte) then return false; end if;
  insert into gestionale.risposte (chiave) values (p_chiave); return true;
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'g\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f); execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
