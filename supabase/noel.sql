-- =====================================================================
-- Tournoi des Prénoms : cadeau de Noël (+1 000 points)
-- Chaque joueur récupère lui-même son cadeau avec le bouton du pop-up,
-- uniquement le 25 décembre 2026 (heure de Paris), et une seule fois.
-- À coller une seule fois dans Supabase > SQL Editor, puis "Run".
-- Le script peut être relancé sans risque.
-- =====================================================================

-- Qui a déjà récupéré son cadeau (illisible depuis l'appli)
create table if not exists public.christmas_gifts (
  user_id    uuid primary key references public.users (id) on delete cascade,
  claimed_at timestamptz not null default now()
);
alter table public.christmas_gifts enable row level security;
revoke all on public.christmas_gifts from anon, authenticated;

-- Récupérer le cadeau : 'ok', 'already' (déjà récupéré), 'closed' (pas le 25 décembre) ou 'not_player'
create or replace function public.claim_christmas_gift(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted int;
begin
  if (now() at time zone 'Europe/Paris')::date <> date '2026-12-25' then
    return 'closed';
  end if;
  if not exists (select 1 from users where id = p_user_id and role = 'bettor') then
    return 'not_player';
  end if;

  insert into christmas_gifts (user_id) values (p_user_id) on conflict (user_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return 'already';
  end if;

  -- Ajout direct sur le solde actuel : rien n'est écrasé, même pendant un pari ou la clôture de minuit
  update users set points = points + 1000 where id = p_user_id;
  return 'ok';
end;
$$;
revoke all on function public.claim_christmas_gift(uuid) from public;
grant execute on function public.claim_christmas_gift(uuid) to anon, authenticated, service_role;

-- Savoir si un joueur a déjà récupéré son cadeau (pour ne plus lui proposer le bouton)
create or replace function public.christmas_gift_claimed(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from christmas_gifts where user_id = p_user_id)
$$;
revoke all on function public.christmas_gift_claimed(uuid) from public;
grant execute on function public.christmas_gift_claimed(uuid) to anon, authenticated, service_role;

-- Vérification : doit afficher 2 lignes
select routine_name from information_schema.routines
 where routine_schema = 'public' and routine_name in ('claim_christmas_gift', 'christmas_gift_claimed');
