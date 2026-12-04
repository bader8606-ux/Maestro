-- Workspace files are available only through the authenticated maestro-api.
create table public.maestro_exhibition_assets (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default gen_random_uuid(),
  kind text not null check (kind in ('floor-plan', 'booth-design', 'render')),
  title text not null check (char_length(title) between 1 and 200),
  display_group text not null default '' check (char_length(display_group) <= 100),
  source_date date,
  approval text not null check (approval in ('preliminary', 'approved')),
  version integer not null default 1 check (version > 0),
  revision integer not null default 1 check (revision > 0),
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 240),
  mime text not null check (mime in ('image/png', 'image/jpeg', 'image/webp', 'application/pdf')),
  size integer not null check (size between 1 and 10485760),
  path text not null unique,
  preview_path text unique,
  placements jsonb not null default '[]'::jsonb,
  unique (family_id, version),
  check (kind <> 'render' or mime <> 'application/pdf'),
  check (kind = 'floor-plan' or placements = '[]'::jsonb),
  check (kind <> 'render' or preview_path is null),
  check (kind <> 'floor-plan' or mime <> 'application/pdf' or preview_path is not null),
  check (jsonb_typeof(placements) = 'array')
);

create unique index maestro_current_exhibition_asset
  on public.maestro_exhibition_assets (family_id) where is_current;
create unique index maestro_current_exhibition_floor_plan
  on public.maestro_exhibition_assets (kind) where is_current and kind = 'floor-plan';
create unique index maestro_current_exhibition_design_group
  on public.maestro_exhibition_assets (lower(display_group))
  where is_current and kind = 'booth-design' and display_group <> '';

alter table public.maestro_exhibition_assets enable row level security;
revoke all on table public.maestro_exhibition_assets from anon, authenticated;
grant all on table public.maestro_exhibition_assets to service_role;

create function public.maestro_replace_exhibition_asset(
  asset_id uuid, expected_revision integer, replacement jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare
  previous public.maestro_exhibition_assets%rowtype;
  incoming public.maestro_exhibition_assets%rowtype;
  replacement_id uuid;
begin
  -- Lock the version before retiring it so concurrent replacement and placement
  -- edits cannot both commit against the same revision.
  select * into previous from public.maestro_exhibition_assets
    where id = asset_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Exhibition asset not found.';
  end if;
  if not previous.is_current or previous.revision <> expected_revision then
    raise exception using errcode = '40001', message = 'Exhibition asset changed.';
  end if;
  incoming := jsonb_populate_record(null::public.maestro_exhibition_assets, replacement);
  if incoming.kind is distinct from previous.kind then
    raise exception using errcode = '22023', message = 'A replacement must have the same kind.';
  end if;
  update public.maestro_exhibition_assets
    set is_current = false where id = asset_id;
  insert into public.maestro_exhibition_assets (
    family_id, kind, title, display_group, source_date, approval, version,
    name, mime, size, path, preview_path, placements
  ) values (
    previous.family_id, previous.kind, incoming.title, incoming.display_group,
    incoming.source_date, incoming.approval, previous.version + 1,
    incoming.name, incoming.mime, incoming.size, incoming.path, incoming.preview_path,
    incoming.placements
  ) returning id into replacement_id;
  return replacement_id;
end;
$$;
revoke all on function public.maestro_replace_exhibition_asset(uuid, integer, jsonb)
  from public, anon, authenticated;
grant execute on function public.maestro_replace_exhibition_asset(uuid, integer, jsonb)
  to service_role;
