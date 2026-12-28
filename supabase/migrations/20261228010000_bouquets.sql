-- Bouquets made from harvested stems, and the look of each player's avatar.

alter table public.plants add column type text check (type in ('flower', 'filler', 'greenery'));
update public.plants set type = case
  when id in ('babys-breath', 'waxflower', 'lavender') then 'filler'
  when id in ('fern', 'eucalyptus') then 'greenery'
  else 'flower'
end;
alter table public.plants alter column type set not null;

-- Null means the standard look. The browser checks the parts, because it owns the sprites.
alter table public.profiles add column avatar jsonb
  check (jsonb_typeof(avatar) = 'object' and length(avatar::text) <= 500);

create table public.bouquets (
  id uuid primary key default gen_random_uuid(),
  -- Only the maker can sell a bouquet. An owner who is not the maker got it from somebody.
  maker uuid not null references public.profiles (id) on delete cascade,
  owner uuid not null references public.profiles (id) on delete cascade,
  wrap text not null check (wrap in ('kraft', 'pink-paper')),
  -- One plant or null per place, in the order of the slots in public/sprites/manifest.json:
  -- 4 places for greenery, then 10 for flowers and fillers.
  slots text[] not null check (array_ndims(slots) = 1 and array_length(slots, 1) = 14),
  created_at timestamptz not null default now()
);
create index on public.bouquets (owner, created_at);
create index on public.bouquets (maker);

alter table public.bouquets enable row level security;
revoke all on public.bouquets from anon, authenticated;

create or replace function public.farm_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'now', floor(extract(epoch from clock_timestamp()) * 1000),
    'coins', p.coins,
    'xp', p.xp,
    'avatar', p.avatar,
    'plots', (
      select jsonb_agg(jsonb_build_object(
        'number', number,
        'plant', plant,
        'plantedAt', floor(extract(epoch from planted_at) * 1000),
        'readyAt', ceil(extract(epoch from ready_at) * 1000),
        'watered', watered
      ) order by number)
      from public.plots where owner = p.id
    ),
    'inventory', (
      select coalesce(jsonb_object_agg(plant, jsonb_build_object('seeds', seeds, 'stems', stems)), '{}')
      from public.inventory where owner = p.id
    ),
    'bouquets', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'wrap', wrap, 'slots', to_jsonb(slots), 'mine', maker = owner
      ) order by created_at desc, id), '[]')
      from public.bouquets where owner = p.id
    )
  )
  from public.profiles p where p.id = (select auth.uid());
$$;

create function public.save_avatar(look jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
begin
  if look is null or jsonb_typeof(look) <> 'object' or length(look::text) > 500 then
    raise exception 'This look cannot be saved';
  end if;
  update public.profiles set avatar = look where id = player.id;
  return public.farm_state();
end;
$$;

create function public.make_bouquet(paper text, places text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  used record;
begin
  if paper is null or paper not in ('kraft', 'pink-paper') then
    raise exception 'That wrapping does not exist';
  end if;
  if array_ndims(places) is distinct from 1 or array_length(places, 1) <> 14 or array_lower(places, 1) <> 1 then
    raise exception 'This bouquet has the wrong size';
  end if;
  if exists (
    select from unnest(places) with ordinality as place (plant, number)
    left join public.plants on plants.id = place.plant
    where place.plant is not null
      and (plants.id is null or (plants.type = 'greenery') <> (place.number <= 4))
  ) then
    raise exception 'A flower is in the wrong place';
  end if;
  if (select count(*) from unnest(places[5:14]) as plant where plant is not null) < 3 then
    raise exception 'A bouquet needs at least 3 flowers or fillers';
  end if;
  if (select count(*) from public.bouquets where owner = player.id) >= 24 then
    raise exception 'You can keep 24 bouquets. Sell one first';
  end if;

  for used in select plant, count(*) as amount from unnest(places) as plant where plant is not null group by plant loop
    update public.inventory set stems = stems - used.amount
      where owner = player.id and plant = used.plant and stems >= used.amount;
    if not found then
      raise exception 'You do not have enough stems for this bouquet';
    end if;
  end loop;

  insert into public.bouquets (maker, owner, wrap, slots) values (player.id, player.id, paper, places);
  -- 1 XP for each stem.
  update public.profiles set xp = xp + (select count(plant) from unnest(places) as plant) where id = player.id;
  return public.farm_state();
end;
$$;

-- The flower buyer pays 1.5 times the value of the stems, rounded down.
create function public.sell_bouquet(bouquet_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  sold text[];
begin
  delete from public.bouquets where id = bouquet_id and owner = player.id and maker = player.id returning slots into sold;
  if not found then
    raise exception 'You can only sell bouquets you made and still have';
  end if;
  perform private.add_coins(
    player.id,
    (select floor(sum(plants.sell_price) * 1.5)::integer from unnest(sold) as plant join public.plants on plants.id = plant),
    'sell bouquet');
  return public.farm_state();
end;
$$;

revoke execute on function
  public.save_avatar(jsonb), public.make_bouquet(text, text[]), public.sell_bouquet(uuid) from public, anon;
grant execute on function
  public.save_avatar(jsonb), public.make_bouquet(text, text[]), public.sell_bouquet(uuid) to authenticated;
