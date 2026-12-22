-- L'API di Supabase rifiuta gli update senza where: la riga unica di revisione va indicata.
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
