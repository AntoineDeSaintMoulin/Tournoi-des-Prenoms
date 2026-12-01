-- =====================================================================
-- Tournoi des Prénoms : classement des parents + passage automatique
-- au match suivant tous les soirs à minuit (heure de Paris).
-- À coller une seule fois dans Supabase > SQL Editor, puis "Run".
-- Le script peut être relancé sans risque (il remplace l'existant).
-- =====================================================================

-- 1) Classement des parents (1 = préféré). Il décide du vainqueur de chaque
--    match, sauf si un parent choisit un autre vainqueur dans l'Espace Parents.
alter table baby_names add column if not exists parent_rank int;

update baby_names b set parent_rank = r.rang
from (values
  ('Basile',1),('Lucas',2),('Jules',3),('Edouard',4),('Oscar',5),('Gaspard',6),
  ('Arthur',7),('Henri',8),('Robin',9),('Léon',10),('Sacha',11),('Clément',12),
  ('Louis',13),('Charles',14),('Félix',15),('Colin',16),('Augustin',17),('Charly',18),
  ('Raphaël',19),('Adrien',20),('Achille',21),('Timéo',22),('Alexandre',23),('Martin',24),
  ('Emile',25),('César',26),('Victor',27),('Théo',28),('Julien',29),('Noah',30),
  ('Arnaud',31),('Tom',32)
) as r(prenom, rang)
where b.name = r.prenom;

-- 2) Heure d'ouverture de chaque match (évite de clôturer deux matchs le même jour)
alter table matchups add column if not exists opened_at timestamptz;
update matchups set opened_at = now() where status = 'live' and opened_at is null;

-- 3) Clôture du match du jour et ouverture du suivant
create or replace function public.advance_tournament()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  paris_now timestamp := now() at time zone 'Europe/Paris';
  live      matchups%rowtype;
  nxt       matchups%rowtype;
  rank_a    int;
  rank_b    int;
  winner    uuid;
  idx       int;
begin
  -- Le tournoi démarre le 15 décembre 2026 à minuit (heure de Paris)
  if paris_now < timestamp '2026-12-15 00:00' - interval '10 minutes' then
    return 'Pas encore commencé';
  end if;

  select * into live from matchups where status = 'live' order by day_number limit 1;

  -- Aucun match en cours : au tout premier passage, on ouvre le match 1
  if not found then
    if exists (select 1 from matchups where status = 'completed') then
      return 'Tournoi terminé (aucun match en cours)';
    end if;
    update matchups set status = 'live', opened_at = now()
    where day_number = (select min(day_number) from matchups);
    return 'Match 1 ouvert';
  end if;

  -- Match ouvert il y a moins de 20 h (ex. clôturé à la main dans la soirée) : on attend demain
  if live.opened_at is not null and live.opened_at > now() - interval '20 hours' then
    return 'Match ' || live.id || ' ouvert récemment, rien à faire';
  end if;

  if live.name_a_id is null or live.name_b_id is null then
    raise exception 'Match % incomplet : il manque un prénom', live.id;
  end if;

  -- Vainqueur : choix d'un parent s'il y en a un, sinon le mieux classé
  if live.parent_choice_id in (live.name_a_id, live.name_b_id) then
    winner := live.parent_choice_id;
  else
    select parent_rank into rank_a from baby_names where id = live.name_a_id;
    select parent_rank into rank_b from baby_names where id = live.name_b_id;
    winner := case when coalesce(rank_a, 999) <= coalesce(rank_b, 999)
                   then live.name_a_id else live.name_b_id end;
  end if;

  -- Paiement des paris gagnants (même calcul que l'appli : mise x cote, arrondi)
  update users u
  set points             = u.points + w.payout,
      total_won          = u.total_won + w.profit,
      winning_bets_count = u.winning_bets_count + w.nb
  from (
    select user_id,
           sum(round(points_bet * odds_at_bet_time))              as payout,
           sum(round(points_bet * odds_at_bet_time) - points_bet) as profit,
           count(*)                                               as nb
    from bets
    where matchup_id = live.id and status = 'active' and chosen_name_id = winner
    group by user_id
  ) w
  where u.id = w.user_id;

  update bets set status = 'won', payout_amount = round(points_bet * odds_at_bet_time)
  where matchup_id = live.id and status = 'active' and chosen_name_id = winner;

  update bets set status = 'lost', payout_amount = 0
  where matchup_id = live.id and status = 'active';

  update matchups set status = 'completed', winner_id = winner where id = live.id;

  -- Le vainqueur rejoint le match suivant dans l'arbre (place A ou B)
  select count(*) into idx from matchups where round = live.round and id < live.id;
  select * into nxt from matchups where round = live.round + 1 order by id offset idx / 2 limit 1;
  if found then
    if idx % 2 = 0 then
      update matchups set name_a_id = winner where id = nxt.id;
    else
      update matchups set name_b_id = winner where id = nxt.id;
    end if;
  end if;

  -- Ouverture du match du lendemain
  update matchups set status = 'live', opened_at = now() where day_number = live.day_number + 1;

  return 'Match ' || live.id || ' terminé';
end;
$$;

-- Personne ne peut déclencher la fonction depuis l'appli : seuls le planificateur et la clé secrète
revoke all on function public.advance_tournament() from public, anon, authenticated;
grant execute on function public.advance_tournament() to service_role;

-- 4) Programmation : tous les jours à 23:00 UTC = minuit à Paris (heure d'hiver, valable jusqu'à fin mars)
create extension if not exists pg_cron;

select cron.unschedule(jobid) from cron.job where jobname = 'tournoi-minuit';
select cron.schedule('tournoi-minuit', '0 23 * * *', 'select public.advance_tournament()');

-- Petite fonction de contrôle (lecture seule) pour vérifier la programmation
create or replace function public.tournament_cron_status()
returns table(jobname text, schedule text, active boolean)
language sql
security definer
set search_path = public, cron
as $$ select jobname, schedule, active from cron.job where jobname = 'tournoi-minuit' $$;

revoke all on function public.tournament_cron_status() from public, anon, authenticated;
grant execute on function public.tournament_cron_status() to service_role;

-- Vérification : doit afficher 32 prénoms classés et la tâche "tournoi-minuit"
select count(*) as prenoms_classes from baby_names where parent_rank is not null;
select jobname, schedule, active from cron.job where jobname = 'tournoi-minuit';
