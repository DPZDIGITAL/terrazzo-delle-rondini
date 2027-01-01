-- Le date occupate che il sito pubblico può vedere: solo intervalli (partenza esclusa), da oggi a 18 mesi.
-- Soggiorni attaccati diventano un intervallo solo, così da fuori non si distinguono le singole prenotazioni.
create function public.g_occupato() returns jsonb language sql stable set search_path = '' as $$
  with f as (select daterange(o, (o + interval '18 months')::date) as r from (select (now() at time zone 'Europe/Rome')::date as o) x)
  select jsonb_object_agg(s.sol, coalesce((
    select jsonb_agg(jsonb_build_array(lower(u), upper(u)) order by lower(u)) from unnest((
      select range_agg(daterange(p.dal, p.al) * f.r) from gestionale.prenotazioni p, f
      where p.stato in ('confermata', 'chiuso') and gestionale.tocca(p.sol, s.sol) and daterange(p.dal, p.al) && f.r)) u), '[]'))
  from unnest(array['app', 'nido', 'volo']) as s(sol);
$$;
revoke execute on function public.g_occupato() from public, anon, authenticated;
grant execute on function public.g_occupato() to service_role;
