-- Clothes, hats, glasses and wraps that cost coins once. Same prices as in src/shared/game/wardrobe.ts.

create table public.items (id text primary key, price integer not null check (price > 0));
insert into public.items (id, price) values
  ('wrap:pink-paper', 120),
  ('outfit:sweater', 200),
  ('glasses:round', 80),
  ('glasses:square', 80),
  ('glasses:sunglasses', 300),
  ('glasses:hearts', 500),
  ('hat:cap', 120),
  ('hat:beanie', 120),
  ('hat:straw-hat', 250),
  ('hat:flower-crown', 800),
  ('hat:cat-ears', 1500),
  ('hat:crown', 5000);

alter table public.items enable row level security;
revoke all on public.items from anon, authenticated;
grant select on public.items to authenticated;
create policy "Everyone can read the prices" on public.items for select to authenticated using (true);

create table public.wardrobe (
  owner uuid not null references public.profiles (id) on delete cascade,
  item text not null references public.items (id),
  primary key (owner, item)
);
alter table public.wardrobe enable row level security;
revoke all on public.wardrobe from anon, authenticated;

-- Everything was free until now. Players keep what they wear and the wraps they used.
insert into public.wardrobe (owner, item)
  select profiles.id, items.id from public.profiles join public.items
    on items.id in ('outfit:' || (avatar ->> 'outfit'), 'hat:' || (avatar ->> 'hat'), 'glasses:' || (avatar ->> 'glasses'))
  union
  select maker, items.id from public.bouquets join public.items on items.id = 'wrap:' || wrap where maker is not null
  union
  select sender, items.id from public.gifts join public.items on items.id = 'wrap:' || wrap where sender is not null;

create or replace function public.farm_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'now', floor(extract(epoch from clock_timestamp()) * 1000),
    'coins', p.coins,
    'xp', p.xp,
    'avatar', p.avatar,
    'name', p.name,
    'stallCoins', p.stall_coins,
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
        'id', id, 'wrap', wrap, 'slots', to_jsonb(slots), 'mine', not passed_on, 'price', price
      ) order by created_at desc, id), '[]')
      from public.bouquets where owner = p.id
    ),
    'wardrobe', (select coalesce(jsonb_agg(item order by item), '[]') from public.wardrobe where owner = p.id),
    'mail', (
      select coalesce(jsonb_agg(private.gift_card(g) order by g.created_at desc, g.id), '[]')
      from public.gifts g where g.recipient = p.id
    ),
    -- The sender needs these again when a link gets lost.
    'links', (
      select coalesce(jsonb_agg(private.gift_card(g) order by g.created_at desc, g.id), '[]')
      from (select * from public.gifts where sender = p.id and is_link order by created_at desc, id limit 20) g
    )
  )
  from public.profiles p where p.id = (select auth.uid());
$$;

-- The expected price protects the player when prices change while the menu is open.
create function public.buy_items(wanted text[], expected_price integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  total integer;
begin
  with bought as (
    insert into public.wardrobe (owner, item)
      select player.id, id from public.items where id = any (wanted)
      on conflict do nothing returning item
  )
  select sum(price) into total from bought join public.items on items.id = bought.item;
  if total is null then
    raise exception 'You already own this';
  end if;
  if total is distinct from expected_price then
    raise exception 'The price has changed. Open the menu again';
  end if;
  perform private.add_coins(player.id, -total, 'buy items');
  return public.farm_state();
end;
$$;

create or replace function public.save_avatar(look jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
begin
  if look is null or jsonb_typeof(look) <> 'object' or length(look::text) > 500 then
    raise exception 'This look cannot be saved';
  end if;
  if exists (
    select from public.items
    where items.id in ('outfit:' || (look ->> 'outfit'), 'hat:' || (look ->> 'hat'), 'glasses:' || (look ->> 'glasses'))
      and not exists (select from public.wardrobe where owner = player.id and item = items.id)
  ) then
    raise exception 'Buy everything you want to wear first';
  end if;
  update public.profiles set avatar = look where id = player.id;
  return public.farm_state();
end;
$$;

create or replace function public.make_bouquet(paper text, places text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  used record;
begin
  if paper is null or paper not in ('kraft', 'pink-paper') then
    raise exception 'That wrapping does not exist';
  end if;
  if exists (select from public.items where id = 'wrap:' || paper)
    and not exists (select from public.wardrobe where owner = player.id and item = 'wrap:' || paper) then
    raise exception 'Buy this wrapping first';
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

revoke execute on function public.buy_items(text[], integer) from public, anon;
grant execute on function public.buy_items(text[], integer) to authenticated;
