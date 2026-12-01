-- =====================================================================
-- Tournoi des Prénoms : sauvegardes
--   1) Journal de toutes les modifications (paris, commentaires, joueurs,
--      matchs, prénoms, réglages) : rien n'est jamais perdu, même supprimé.
--   2) Photo complète du tournoi chaque soir à 23h55 (heure de Paris),
--      juste avant la clôture de minuit, et à la demande.
--   3) Restauration d'une photo pour reprendre le tournoi où il en était.
-- À coller une seule fois dans Supabase > SQL Editor, puis "Run".
-- Le script peut être relancé sans risque.
-- =====================================================================

-- ---------- 1) Journal des modifications ----------
create table if not exists public.history_log (
  id         bigserial primary key,
  at         timestamptz not null default now(),
  table_name text not null,
  action     text not null,            -- INSERT, UPDATE ou DELETE
  row_id     text,
  old_row    jsonb,                    -- la ligne avant (UPDATE, DELETE)
  new_row    jsonb                     -- la ligne après (INSERT, UPDATE)
);
-- Lecture et écriture interdites depuis l'appli : seules la base et la clé secrète y accèdent
alter table public.history_log enable row level security;
revoke all on public.history_log from anon, authenticated;

create or replace function public.log_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ligne jsonb := case when TG_OP = 'DELETE' then to_jsonb(OLD) else to_jsonb(NEW) end;
begin
  insert into history_log (table_name, action, row_id, old_row, new_row)
  values (
    TG_TABLE_NAME,
    TG_OP,
    coalesce(ligne ->> 'id', ligne ->> 'key'),
    case when TG_OP in ('UPDATE', 'DELETE') then to_jsonb(OLD) end,
    case when TG_OP in ('INSERT', 'UPDATE') then to_jsonb(NEW) end
  );
  return null;
end;
$$;
revoke all on function public.log_change() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['bets', 'comments', 'users', 'matchups', 'baby_names', 'settings'] loop
    execute format('drop trigger if exists %I on public.%I', 'journal_' || t, t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.log_change()',
      'journal_' || t, t
    );
  end loop;
end;
$$;

-- ---------- 2) Photos complètes du tournoi ----------
create table if not exists public.snapshots (
  id       bigserial primary key,
  taken_at timestamptz not null default now(),
  reason   text,
  data     jsonb not null
);
alter table public.snapshots enable row level security;
revoke all on public.snapshots from anon, authenticated;

create or replace function public.take_snapshot(reason text default 'manuelle')
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id bigint;
begin
  insert into snapshots (reason, data)
  values (
    left(coalesce(reason, 'manuelle'), 200),
    jsonb_build_object(
      'users',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from users t),
      'baby_names', (select coalesce(jsonb_agg(to_jsonb(t) order by t.seed), '[]'::jsonb) from baby_names t),
      'matchups',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]'::jsonb) from matchups t),
      'bets',       (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from bets t),
      'comments',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from comments t),
      'settings',   (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from settings t)
    )
  )
  returning id into new_id;
  return new_id;
end;
$$;
-- L'Espace Parents peut demander une photo (elle reste illisible depuis l'appli)
revoke all on function public.take_snapshot(text) from public;
grant execute on function public.take_snapshot(text) to anon, authenticated, service_role;

-- ---------- 3) Restauration d'une photo ----------
-- Remet prénoms, joueurs, matchs, paris et commentaires dans l'état de la photo.
-- Une photo de sécurité de l'état actuel est prise juste avant, pour pouvoir revenir en arrière.
-- Les joueurs inscrits après la photo sont conservés.
create or replace function public.restore_snapshot(snap_id bigint)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  snap   jsonb;
  safety bigint;
  t      text;
  pk     text;
  cols   text;
  excl   text;
begin
  select data into snap from snapshots where id = snap_id;
  if snap is null then
    raise exception 'Sauvegarde n°% introuvable', snap_id;
  end if;

  safety := take_snapshot('avant restauration de la sauvegarde n°' || snap_id);

  -- Paris et commentaires sont remplacés en entier
  delete from bets;
  delete from comments;

  -- Prénoms, joueurs, réglages puis matchs : mis à jour ou recréés
  foreach t in array array['baby_names', 'users', 'settings', 'matchups'] loop
    pk := case when t = 'settings' then 'key' else 'id' end;
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position),
           string_agg('excluded.' || quote_ident(column_name), ', ' order by ordinal_position)
      into cols, excl
      from information_schema.columns
     where table_schema = 'public' and table_name = t;
    execute format(
      'insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1)
       on conflict (%I) do update set (%s) = row(%s)',
      t, cols, cols, t, pk, cols, excl
    ) using coalesce(snap -> t, '[]'::jsonb);
  end loop;

  foreach t in array array['bets', 'comments'] loop
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
      into cols
      from information_schema.columns
     where table_schema = 'public' and table_name = t;
    execute format(
      'insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1)',
      t, cols, cols, t
    ) using coalesce(snap -> t, '[]'::jsonb);
  end loop;

  return 'Sauvegarde n°' || snap_id || ' restaurée (copie de sécurité de l''état précédent : n°' || safety || ')';
end;
$$;
revoke all on function public.restore_snapshot(bigint) from public, anon, authenticated;
grant execute on function public.restore_snapshot(bigint) to service_role;

-- Liste des photos (sans leur contenu), pour choisir laquelle restaurer
create or replace function public.list_snapshots()
returns table (id bigint, taken_at timestamptz, reason text, nb_paris int, nb_commentaires int, nb_joueurs int)
language sql
security definer
set search_path = public
as $$
  select id, taken_at, reason,
         jsonb_array_length(data -> 'bets'),
         jsonb_array_length(data -> 'comments'),
         jsonb_array_length(data -> 'users')
  from snapshots
  order by id desc
$$;
revoke all on function public.list_snapshots() from public, anon, authenticated;
grant execute on function public.list_snapshots() to service_role;

-- ---------- 4) Photo automatique chaque soir à 23h55 (Paris) = 22:55 UTC (heure d'hiver) ----------
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'tournoi-sauvegarde';
select cron.schedule('tournoi-sauvegarde', '55 22 * * *', $$select public.take_snapshot('quotidienne (avant minuit)')$$);

-- Première photo tout de suite
select public.take_snapshot('initiale') as premiere_sauvegarde;

-- Vérification : doit afficher les 2 tâches (clôture de minuit + sauvegarde)
select jobname, schedule, active from cron.job where jobname in ('tournoi-minuit', 'tournoi-sauvegarde');
