-- ============================================================
-- Migration 0002: Production Hardening
-- Idempotent migration for existing AA Tracker Supabase DBs
-- ============================================================

-- 1. Revoke overly broad privileges from anon & authenticated (prevent TRUNCATE / RLS bypass)
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all tables in schema public from authenticated;
revoke all on all sequences in schema public from authenticated;

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.api_keys to authenticated;
grant select, update, delete on public.accounts to authenticated;
grant select, delete on public.run_logs to authenticated;
grant select on public.inventory_snapshots to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- 2. Tighten RLS policies to authenticated role only
drop policy if exists "Users manage own api_keys" on public.api_keys;
create policy "Users manage own api_keys"
  on public.api_keys for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users view own accounts" on public.accounts;
create policy "Users view own accounts"
  on public.accounts for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users view own run_logs" on public.run_logs;
create policy "Users view own run_logs"
  on public.run_logs for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users view own inventory_snapshots" on public.inventory_snapshots;
create policy "Users view own inventory_snapshots"
  on public.inventory_snapshots for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Drop duplicate index on api_keys(api_key) (already enforced by UNIQUE constraint)
drop index if exists public.idx_api_keys_key;

-- 4. User share settings (supports revoking all share links via token_version increment)
create table if not exists public.user_share_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_version integer not null default 1 check (token_version >= 1),
  updated_at timestamptz not null default now()
);

alter table public.user_share_settings enable row level security;

drop policy if exists "Users manage own share_settings" on public.user_share_settings;
create policy "Users manage own share_settings"
  on public.user_share_settings for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.user_share_settings to authenticated;
grant all on public.user_share_settings to service_role;

-- 5. Add run_id for idempotent run_log deduplication
alter table public.run_logs add column if not exists run_id text;

create unique index if not exists idx_run_logs_user_run_id
  on public.run_logs(user_id, run_id)
  where run_id is not null;

-- 6. Add missing performance indexes
create index if not exists idx_inventory_snapshots_user
  on public.inventory_snapshots(user_id);

create index if not exists idx_run_logs_account
  on public.run_logs(account_id);

create index if not exists idx_run_logs_user_bot_time
  on public.run_logs(user_id, bot_name, created_at desc);

-- 7. Data integrity check constraints (safe / idempotent)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'accounts_status_check'
  ) then
    alter table public.accounts
      add constraint accounts_status_check
      check (status in ('farming', 'lobby', 'offline'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'run_logs_result_check'
  ) then
    alter table public.run_logs
      add constraint run_logs_result_check
      check (result in ('Win', 'Lose'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'run_logs_duration_nonneg_check'
  ) then
    alter table public.run_logs
      add constraint run_logs_duration_nonneg_check
      check (duration_sec >= 0);
  end if;
end $$;

-- 8. Atomic inventory_snapshots merge RPC (prevents concurrent read-modify-write races)
create or replace function public.merge_inventory_snapshot(
  p_user_id uuid,
  p_account_id uuid,
  p_currencies jsonb,
  p_tower jsonb,
  p_is_lobby boolean,
  p_team jsonb,
  p_units jsonb,
  p_items jsonb,
  p_items_complete boolean,
  p_updated_at timestamptz default now()
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prev_cur jsonb;
  v_prev_items jsonb;
  v_merged_cur jsonb;
  v_prev_tower jsonb;
  v_merged_event_floors jsonb;
  v_resolved_tower jsonb;
  v_incoming_items jsonb;
  v_merged_items jsonb;
  v_incoming_portals jsonb;
  v_incoming_regular jsonb;
  v_existing_portals jsonb;
  v_existing_regular jsonb;
  v_dawn_amount jsonb;
begin
  -- Lock existing row if present
  select currencies, items
    into v_prev_cur, v_prev_items
    from public.inventory_snapshots
   where account_id = p_account_id
   for update;

  v_prev_cur := coalesce(v_prev_cur, '{}'::jsonb);
  v_prev_items := coalesce(v_prev_items, '[]'::jsonb);
  v_merged_cur := v_prev_cur || coalesce(p_currencies, '{}'::jsonb);

  -- Merge _tower metadata
  v_prev_tower := case when jsonb_typeof(v_prev_cur -> '_tower') = 'object' then v_prev_cur -> '_tower' else null end;
  if v_prev_tower is not null or (p_tower is not null and jsonb_typeof(p_tower) = 'object') then
    v_merged_event_floors := coalesce(v_prev_tower -> 'event_floors', '{}'::jsonb)
                          || coalesce(p_tower -> 'event_floors', '{}'::jsonb);
    v_resolved_tower := coalesce(v_prev_tower, '{}'::jsonb) || coalesce(p_tower, '{}'::jsonb);
    if v_merged_event_floors <> '{}'::jsonb then
      v_resolved_tower := jsonb_set(v_resolved_tower, '{event_floors}', v_merged_event_floors, true);
    else
      v_resolved_tower := v_resolved_tower - 'event_floors';
    end if;

    if p_is_lobby then
      v_resolved_tower := v_resolved_tower - 'active_room' - 'active_event_floor' - 'active_arena_floor';
    elsif p_tower is not null and jsonb_typeof(p_tower) = 'object' then
      if p_tower ? 'active_room' then
        v_resolved_tower := jsonb_set(v_resolved_tower, '{active_room}', p_tower -> 'active_room', true);
      else
        v_resolved_tower := v_resolved_tower - 'active_room';
      end if;
      if p_tower ? 'active_event_floor' then
        v_resolved_tower := jsonb_set(v_resolved_tower, '{active_event_floor}', p_tower -> 'active_event_floor', true);
      else
        v_resolved_tower := v_resolved_tower - 'active_event_floor';
      end if;
      if p_tower ? 'active_arena_floor' then
        v_resolved_tower := jsonb_set(v_resolved_tower, '{active_arena_floor}', p_tower -> 'active_arena_floor', true);
      else
        v_resolved_tower := v_resolved_tower - 'active_arena_floor';
      end if;
    end if;

    v_merged_cur := jsonb_set(v_merged_cur, '{_tower}', v_resolved_tower, true);
  end if;

  if p_team is not null and jsonb_typeof(p_team) = 'array' and jsonb_array_length(p_team) > 0 then
    v_merged_cur := jsonb_set(v_merged_cur, '{_team}', p_team, true);
  end if;

  if p_units is not null and jsonb_typeof(p_units) = 'array' and jsonb_array_length(p_units) > 0 then
    v_merged_cur := jsonb_set(v_merged_cur, '{_units}', p_units, true);
  end if;

  v_incoming_items := case when p_items is not null and jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end;

  -- Sync Dawn Coins currency if present in incoming items
  select elem -> 'amount'
    into v_dawn_amount
    from jsonb_array_elements(v_incoming_items) as elem
   where lower(coalesce(elem ->> 'name', '')) like '%dawn coin%'
     and jsonb_typeof(elem -> 'amount') = 'number'
   limit 1;

  if v_dawn_amount is not null then
    v_merged_cur := jsonb_set(v_merged_cur, '{Dawn Coins}', v_dawn_amount, true);
  end if;

  if p_items_complete then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_merged_items
      from jsonb_array_elements(v_incoming_items) as elem
     where lower(coalesce(elem ->> 'name', '')) <> 'portals';
  else
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_incoming_portals
      from jsonb_array_elements(v_incoming_items) as elem
     where (elem ->> 'category') = 'portal'
        or lower(coalesce(elem ->> 'name', '')) like '%portal%';

    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_incoming_regular
      from jsonb_array_elements(v_incoming_items) as elem
     where not ((elem ->> 'category') = 'portal'
        or lower(coalesce(elem ->> 'name', '')) like '%portal%');

    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_existing_portals
      from jsonb_array_elements(v_prev_items) as elem
     where ((elem ->> 'category') = 'portal'
        or lower(coalesce(elem ->> 'name', '')) like '%portal%')
       and lower(coalesce(elem ->> 'name', '')) <> 'portals';

    select coalesce(jsonb_agg(elem), '[]'::jsonb)
      into v_existing_regular
      from jsonb_array_elements(v_prev_items) as elem
     where not ((elem ->> 'category') = 'portal'
        or lower(coalesce(elem ->> 'name', '')) like '%portal%');

    v_merged_items :=
      (case when jsonb_array_length(v_incoming_portals) > 0 then v_incoming_portals else v_existing_portals end)
      || (case when jsonb_array_length(v_incoming_regular) > 0 then v_incoming_regular else v_existing_regular end);
  end if;

  insert into public.inventory_snapshots (user_id, account_id, currencies, items, updated_at)
  values (p_user_id, p_account_id, v_merged_cur, v_merged_items, p_updated_at)
  on conflict (account_id) do update
    set user_id = excluded.user_id,
        currencies = excluded.currencies,
        items = excluded.items,
        updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.merge_inventory_snapshot(uuid, uuid, jsonb, jsonb, boolean, jsonb, jsonb, jsonb, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.merge_inventory_snapshot(uuid, uuid, jsonb, jsonb, boolean, jsonb, jsonb, jsonb, boolean, timestamptz) to service_role;

-- 9. Log retention pruning function (call via pg_cron or scheduled job)
create or replace function public.prune_old_run_logs(days_to_keep integer default 60)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  if days_to_keep < 1 then
    raise exception 'days_to_keep must be >= 1';
  end if;

  delete from public.run_logs
   where created_at < now() - make_interval(days => days_to_keep);

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.prune_old_run_logs(integer) from public, anon, authenticated;
grant execute on function public.prune_old_run_logs(integer) to service_role;
