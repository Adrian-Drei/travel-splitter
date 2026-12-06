create table public.shared_trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and coalesce(jsonb_typeof(snapshot -> 'participants') = 'array', false)
    and coalesce(jsonb_typeof(snapshot -> 'expenses') = 'array', false)
  ),
  revision integer not null default 0
);

alter table public.shared_trips enable row level security;
revoke all on public.shared_trips from public, anon, authenticated;

create function public.read_shared_trip(trip_id uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'snapshot', trip.snapshot,
    'revision', trip.revision,
    'is_owner', coalesce(trip.owner_id = auth.uid(), false)
  )
  from public.shared_trips as trip where trip.id = trip_id;
$$;

create function public.create_shared_trip(trip_snapshot jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to create a trip' using errcode = '42501';
  end if;

  insert into public.shared_trips (owner_id, snapshot)
  values (auth.uid(), trip_snapshot)
  returning id into new_id;
  return new_id;
end;
$$;

create function public.update_shared_trip(trip_id uuid, expected_revision integer, trip_snapshot jsonb)
returns integer
language sql security definer set search_path = ''
as $$
  update public.shared_trips as trip
  set snapshot = trip_snapshot, revision = trip.revision + 1
  where trip.id = trip_id and trip.owner_id = auth.uid()
    and trip.revision = expected_revision
  returning trip.revision;
$$;

revoke all on function public.read_shared_trip(uuid) from public, anon, authenticated;
revoke all on function public.create_shared_trip(jsonb) from public, anon, authenticated;
revoke all on function public.update_shared_trip(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.read_shared_trip(uuid) to anon, authenticated;
grant execute on function public.create_shared_trip(jsonb) to authenticated;
grant execute on function public.update_shared_trip(uuid, integer, jsonb) to authenticated;
