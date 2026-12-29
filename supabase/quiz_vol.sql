-- =====================================================================
-- Tournoi des Prénoms : paris calculés par la base + quiz des 8es + vols
--   1) Paris : placer et modifier un pari se fait désormais dans la base,
--      en une seule opération. Le solde n'est plus recalculé sur le
--      téléphone, donc rien ne peut être écrasé (vol, clôture de minuit…).
--   2) Quiz du 31 décembre (premier 8e de finale) : 5 questions sur
--      Antoine & Mathilde, une seule tentative par joueur.
--   3) Vol : un joueur qui a tout bon peut voler 500 points (ou moins si
--      la cible en a moins) à un autre joueur, le 31 décembre seulement.
--      Les mises en cours sont protégées : seul le solde disponible compte.
-- À coller une seule fois dans Supabase > SQL Editor, puis "Run".
-- Le script peut être relancé sans risque.
-- =====================================================================

-- Date du jour à Paris (utilisée par le quiz et les vols)
create or replace function public.tournoi_today()
returns date
language sql
stable
as $$ select (now() at time zone 'Europe/Paris')::date $$;

-- ---------- 1) Paris ----------
-- Cote fixe : doit rester identique à FIXED_ODDS dans src/utils/odds.ts
create or replace function public.place_bet(p_user_id uuid, p_matchup_id int, p_name_id uuid, p_amount numeric)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  m      matchups%rowtype;
  u      users%rowtype;
  is_a   boolean;
  nm     text;
  odds   constant numeric := 1.85;
begin
  if p_amount is null or p_amount <= 0 or p_amount <> trunc(p_amount) then
    return json_build_object('ok', false, 'message', 'Le montant du pari doit être un nombre entier de points supérieur à 0.');
  end if;

  select * into m from matchups where id = p_matchup_id for update;
  if not found then
    return json_build_object('ok', false, 'message', 'Match introuvable.');
  end if;
  if m.status <> 'live' then
    return json_build_object('ok', false, 'message', 'Les paris sont fermés pour ce match.');
  end if;
  if p_name_id = m.name_a_id then
    is_a := true;
  elsif p_name_id = m.name_b_id then
    is_a := false;
  else
    return json_build_object('ok', false, 'message', 'Prénom invalide pour ce match.');
  end if;

  select * into u from users where id = p_user_id for update;
  if not found then
    return json_build_object('ok', false, 'message', 'Joueur introuvable.');
  end if;
  if exists (select 1 from bets where user_id = p_user_id and matchup_id = p_matchup_id and status <> 'cancelled') then
    return json_build_object('ok', false, 'message', 'Tu as déjà parié sur ce match.');
  end if;
  if u.points < p_amount then
    return json_build_object('ok', false, 'message',
      'Solde insuffisant ! Tu as ' || trunc(u.points) || ' points disponibles.');
  end if;

  select name into nm from baby_names where id = p_name_id;

  insert into bets (user_id, matchup_id, chosen_name_id, chosen_name, points_bet, odds_at_bet_time, potential_payout, status, day_bet)
  values (p_user_id, p_matchup_id, p_name_id, nm, p_amount, odds, round(p_amount * odds), 'active', m.day_number);

  update users
     set points = points - p_amount,
         total_bets_count = total_bets_count + 1
   where id = p_user_id;

  update matchups
     set votes_a = votes_a + case when is_a then p_amount else 0 end,
         votes_b = votes_b + case when is_a then 0 else p_amount end,
         count_a = count_a + case when is_a then 1 else 0 end,
         count_b = count_b + case when is_a then 0 else 1 end
   where id = p_matchup_id;

  return json_build_object('ok', true, 'message', 'Pari validé : ' || nm);
end;
$$;
revoke all on function public.place_bet(uuid, int, uuid, numeric) from public;
grant execute on function public.place_bet(uuid, int, uuid, numeric) to anon, authenticated, service_role;

create or replace function public.change_bet(p_user_id uuid, p_matchup_id int, p_name_id uuid, p_amount numeric)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  m      matchups%rowtype;
  u      users%rowtype;
  b      bets%rowtype;
  is_a   boolean;
  was_a  boolean;
  nm     text;
  odds   constant numeric := 1.85;
begin
  if p_amount is null or p_amount <= 0 or p_amount <> trunc(p_amount) then
    return json_build_object('ok', false, 'message', 'Le montant du pari doit être un nombre entier de points supérieur à 0.');
  end if;

  select * into m from matchups where id = p_matchup_id for update;
  if not found then
    return json_build_object('ok', false, 'message', 'Match introuvable.');
  end if;
  if m.status <> 'live' then
    return json_build_object('ok', false, 'message', 'Les paris sont fermés pour ce match, impossible de le modifier.');
  end if;
  if p_name_id = m.name_a_id then
    is_a := true;
  elsif p_name_id = m.name_b_id then
    is_a := false;
  else
    return json_build_object('ok', false, 'message', 'Prénom invalide pour ce match.');
  end if;

  select * into u from users where id = p_user_id for update;
  if not found then
    return json_build_object('ok', false, 'message', 'Joueur introuvable.');
  end if;
  select * into b from bets
   where user_id = p_user_id and matchup_id = p_matchup_id and status = 'active'
   for update;
  if not found then
    return json_build_object('ok', false, 'message', 'Aucun pari en cours à modifier sur ce match.');
  end if;

  -- L'ancienne mise est remboursée avant de débiter la nouvelle
  if u.points + b.points_bet < p_amount then
    return json_build_object('ok', false, 'message',
      'Solde insuffisant ! Tu as ' || trunc(u.points + b.points_bet) || ' points disponibles (ancienne mise incluse).');
  end if;

  was_a := b.chosen_name_id = m.name_a_id;
  select name into nm from baby_names where id = p_name_id;

  update bets
     set chosen_name_id = p_name_id,
         chosen_name = nm,
         points_bet = p_amount,
         odds_at_bet_time = odds,
         potential_payout = round(p_amount * odds)
   where id = b.id;

  update users set points = points + b.points_bet - p_amount where id = p_user_id;

  update matchups
     set votes_a = greatest(0, votes_a - case when was_a then b.points_bet else 0 end + case when is_a then p_amount else 0 end),
         votes_b = greatest(0, votes_b - case when was_a then 0 else b.points_bet end + case when is_a then 0 else p_amount end),
         count_a = greatest(0, count_a - case when was_a then 1 else 0 end + case when is_a then 1 else 0 end),
         count_b = greatest(0, count_b - case when was_a then 0 else 1 end + case when is_a then 0 else 1 end)
   where id = p_matchup_id;

  return json_build_object('ok', true, 'message', 'Pari modifié : ' || nm || ' (' || trunc(p_amount) || ' PTS)');
end;
$$;
revoke all on function public.change_bet(uuid, int, uuid, numeric) from public;
grant execute on function public.change_bet(uuid, int, uuid, numeric) to anon, authenticated, service_role;

-- ---------- 2) Quiz des 8es de finale (31 décembre) ----------
create table if not exists public.quiz_attempts (
  user_id     uuid primary key references public.users (id) on delete cascade,
  answered_at timestamptz not null default now(),
  answers     text[] not null,
  success     boolean not null
);
alter table public.quiz_attempts enable row level security;
revoke all on public.quiz_attempts from anon, authenticated;

create table if not exists public.thefts (
  id          bigserial primary key,
  thief_id    uuid not null references public.users (id) on delete cascade,
  victim_id   uuid not null references public.users (id) on delete cascade,
  amount      numeric not null,
  stolen_at   timestamptz not null default now(),
  victim_seen boolean not null default false
);
-- Un seul vol par voleur
create unique index if not exists thefts_one_per_thief on public.thefts (thief_id);
alter table public.thefts enable row level security;
revoke all on public.thefts from anon, authenticated;

-- Les bonnes réponses restent dans la base : l'appli ne les connaît pas avant la réponse du joueur
create or replace function public.quiz_answer_key()
returns text[]
language sql
immutable
as $$ select array['Vietnam', 'Îles Canaries', 'Milo', 'Rue du Noyer', 'Oui'] $$;
revoke all on function public.quiz_answer_key() from public, anon, authenticated;

-- Répondre au quiz (une seule tentative) : statut 'done', 'already', 'closed' ou 'not_player'
create or replace function public.submit_quiz(p_user_id uuid, p_answers text[])
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  ok       boolean;
  inserted int;
  previous quiz_attempts%rowtype;
begin
  if tournoi_today() <> date '2026-12-31' then
    return json_build_object('status', 'closed');
  end if;
  if not exists (select 1 from users where id = p_user_id and role = 'bettor') then
    return json_build_object('status', 'not_player');
  end if;

  ok := coalesce(p_answers = quiz_answer_key(), false);
  insert into quiz_attempts (user_id, answers, success)
  values (p_user_id, coalesce(p_answers, '{}'), ok)
  on conflict (user_id) do nothing;
  get diagnostics inserted = row_count;

  if inserted = 0 then
    select * into previous from quiz_attempts where user_id = p_user_id;
    return json_build_object('status', 'already', 'success', previous.success, 'correct', quiz_answer_key());
  end if;
  return json_build_object('status', 'done', 'success', ok, 'correct', quiz_answer_key());
end;
$$;
revoke all on function public.submit_quiz(uuid, text[]) from public;
grant execute on function public.submit_quiz(uuid, text[]) to anon, authenticated, service_role;

-- Où en est un joueur : quiz tenté ? réussi ? vol déjà fait ?
create or replace function public.quiz_state(p_user_id uuid)
returns json
language sql
security definer
set search_path = public
as $$
  select json_build_object(
    'attempted', exists (select 1 from quiz_attempts where user_id = p_user_id),
    'success',   coalesce((select success from quiz_attempts where user_id = p_user_id), false),
    'stolen',    exists (select 1 from thefts where thief_id = p_user_id)
  )
$$;
revoke all on function public.quiz_state(uuid) from public;
grant execute on function public.quiz_state(uuid) to anon, authenticated, service_role;

-- ---------- 3) Vol de points ----------
-- Statut : 'ok' (avec amount et victim_name), 'closed', 'no_bonus', 'already',
-- 'self', 'bad_target' (parent, inconnu ou jamais parié) ou 'empty' (cible à 0 point disponible)
create or replace function public.steal_points(p_thief_id uuid, p_victim_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  victim users%rowtype;
  taken  numeric;
begin
  if tournoi_today() <> date '2026-12-31' then
    return json_build_object('status', 'closed');
  end if;
  if not exists (select 1 from quiz_attempts where user_id = p_thief_id and success) then
    return json_build_object('status', 'no_bonus');
  end if;
  if exists (select 1 from thefts where thief_id = p_thief_id) then
    return json_build_object('status', 'already');
  end if;
  if p_thief_id = p_victim_id then
    return json_build_object('status', 'self');
  end if;

  -- Verrouille les deux joueurs, toujours dans le même ordre
  perform 1 from users where id in (p_thief_id, p_victim_id) order by id for update;

  select * into victim from users where id = p_victim_id;
  if not found or victim.role <> 'bettor'
     or not exists (select 1 from bets where user_id = p_victim_id) then
    return json_build_object('status', 'bad_target');
  end if;

  -- Seul le solde disponible peut être volé : les mises en cours sont protégées
  taken := least(500, greatest(victim.points, 0));
  if taken <= 0 then
    return json_build_object('status', 'empty', 'victim_name', victim.name);
  end if;

  begin
    insert into thefts (thief_id, victim_id, amount) values (p_thief_id, p_victim_id, taken);
  exception when unique_violation then
    return json_build_object('status', 'already');
  end;

  update users set points = points - taken where id = p_victim_id;
  update users set points = points + taken where id = p_thief_id;

  return json_build_object('status', 'ok', 'amount', taken, 'victim_name', victim.name);
end;
$$;
revoke all on function public.steal_points(uuid, uuid) from public;
grant execute on function public.steal_points(uuid, uuid) to anon, authenticated, service_role;

-- Vols subis et pas encore vus par la victime (pour son pop-up)
create or replace function public.my_unseen_thefts(p_victim_id uuid)
returns json
language sql
security definer
set search_path = public
as $$
  select coalesce(json_agg(json_build_object(
           'id', t.id, 'amount', t.amount, 'stolen_at', t.stolen_at,
           'thief_name', coalesce(u.name, 'Un joueur'), 'thief_avatar', u.avatar)
         order by t.stolen_at), '[]'::json)
  from thefts t
  left join users u on u.id = t.thief_id
  where t.victim_id = p_victim_id and not t.victim_seen
$$;
revoke all on function public.my_unseen_thefts(uuid) from public;
grant execute on function public.my_unseen_thefts(uuid) to anon, authenticated, service_role;

create or replace function public.mark_thefts_seen(p_victim_id uuid)
returns void
language sql
security definer
set search_path = public
as $$ update thefts set victim_seen = true where victim_id = p_victim_id and not victim_seen $$;
revoke all on function public.mark_thefts_seen(uuid) from public;
grant execute on function public.mark_thefts_seen(uuid) to anon, authenticated, service_role;

-- Bilan pour l'Espace Parents : participation au quiz et liste des vols
create or replace function public.quiz_overview()
returns json
language sql
security definer
set search_path = public
as $$
  select json_build_object(
    'attempts',  (select count(*) from quiz_attempts),
    'successes', (select count(*) from quiz_attempts where success),
    'thefts', (
      select coalesce(json_agg(json_build_object(
               'thief', th.name, 'victim', vi.name, 'amount', t.amount, 'stolen_at', t.stolen_at)
             order by t.stolen_at), '[]'::json)
      from thefts t
      left join users th on th.id = t.thief_id
      left join users vi on vi.id = t.victim_id
    )
  )
$$;
revoke all on function public.quiz_overview() from public;
grant execute on function public.quiz_overview() to anon, authenticated, service_role;

-- Vérification : doit afficher 9 lignes
select routine_name from information_schema.routines
 where routine_schema = 'public'
   and routine_name in ('place_bet', 'change_bet', 'submit_quiz', 'quiz_state', 'steal_points',
                        'my_unseen_thefts', 'mark_thefts_seen', 'quiz_overview', 'tournoi_today')
 order by routine_name;
