-- =====================================================================
-- Tournoi des Prénoms : suivi du quiz des 8es pour les parents
-- Le bilan du quiz renvoie aussi la liste des joueurs qui l'ont fait
-- (réussi ou raté), et les avatars des voleurs et des victimes.
-- À coller une seule fois dans Supabase > SQL Editor, puis "Run".
-- Le script peut être relancé sans risque. Il ne modifie aucune donnée.
-- =====================================================================

create or replace function public.quiz_overview()
returns json
language sql
security definer
set search_path = public
as $$
  select json_build_object(
    'attempts',  (select count(*) from quiz_attempts),
    'successes', (select count(*) from quiz_attempts where success),
    'players', (
      select coalesce(json_agg(json_build_object(
               'name', coalesce(u.name, 'Compte supprimé'), 'avatar', u.avatar,
               'success', q.success, 'answered_at', q.answered_at)
             order by q.answered_at), '[]'::json)
      from quiz_attempts q
      left join users u on u.id = q.user_id
    ),
    'thefts', (
      select coalesce(json_agg(json_build_object(
               'thief', th.name, 'thief_avatar', th.avatar,
               'victim', vi.name, 'victim_avatar', vi.avatar,
               'amount', t.amount, 'stolen_at', t.stolen_at)
             order by t.stolen_at), '[]'::json)
      from thefts t
      left join users th on th.id = t.thief_id
      left join users vi on vi.id = t.victim_id
    )
  )
$$;
revoke all on function public.quiz_overview() from public;
grant execute on function public.quiz_overview() to anon, authenticated, service_role;

-- Vérification : doit afficher le nombre de joueurs qui ont fait le quiz
select json_array_length(quiz_overview() -> 'players') as joueurs_dans_le_bilan;
