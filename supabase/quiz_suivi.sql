-- =====================================================================
-- Tournoi des Prénoms : suivi du quiz des 8es pour les parents
-- Le bilan du quiz renvoie aussi la liste des joueurs qui l'ont fait
-- (réussi ou raté) avec les erreurs de ceux qui ont raté, et les avatars des voleurs et des victimes.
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
               'success', q.success, 'answered_at', q.answered_at,
               -- Erreurs des joueurs qui ont raté : numéro de la question (0 à 4) et réponse donnée.
               -- Les bonnes réponses ne sont jamais renvoyées (le quiz est encore ouvert à d'autres).
               'mistakes', (
                 select coalesce(json_agg(json_build_object('q', i - 1, 'given', q.answers[i]) order by i), '[]'::json)
                 from generate_subscripts(quiz_answer_key(), 1) as i
                 where q.answers[i] is distinct from (quiz_answer_key())[i]
               ))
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

-- Vérification : doit afficher les joueurs qui ont raté et leurs erreurs
select p ->> 'name' as joueur, p -> 'mistakes' as erreurs
  from json_array_elements(quiz_overview() -> 'players') as p
 where not (p ->> 'success')::boolean;
