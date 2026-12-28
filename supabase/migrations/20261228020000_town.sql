-- The town: public names, stalls, and buying bouquets from other players.

-- Public names use these words only, so a name can never hurt anybody. src/shared/game/names.ts has the same lists.
create table public.name_words (word text not null, place smallint not null check (place in (1, 2)), primary key (place, word));

insert into public.name_words (word, place) values
  ('Amber', 1), ('Breezy', 1), ('Bright', 1), ('Clover', 1), ('Cozy', 1), ('Dewy', 1), ('Early', 1), ('Fern', 1),
  ('Gentle', 1), ('Golden', 1), ('Happy', 1), ('Hazel', 1), ('Honey', 1), ('Ivory', 1), ('Lucky', 1), ('Maple', 1),
  ('Merry', 1), ('Mint', 1), ('Misty', 1), ('Moss', 1), ('Peachy', 1), ('Quiet', 1), ('Rosy', 1), ('Silver', 1),
  ('Sleepy', 1), ('Sunny', 1), ('Velvet', 1), ('Warm', 1), ('Wild', 1), ('Willow', 1),
  ('Acorn', 2), ('Badger', 2), ('Basket', 2), ('Bee', 2), ('Blossom', 2), ('Brook', 2), ('Bunny', 2), ('Cottage', 2),
  ('Cricket', 2), ('Dove', 2), ('Finch', 2), ('Fox', 2), ('Garden', 2), ('Grove', 2), ('Hedgehog', 2), ('Hill', 2),
  ('Lantern', 2), ('Meadow', 2), ('Moth', 2), ('Orchard', 2), ('Otter', 2), ('Petal', 2), ('Pond', 2), ('Robin', 2),
  ('Sparrow', 2), ('Sprout', 2), ('Teapot', 2), ('Thimble', 2), ('Valley', 2), ('Wren', 2);

alter table public.name_words enable row level security;
revoke all on public.name_words from anon, authenticated;
grant select on public.name_words to authenticated;
create policy "Everyone can read the words" on public.name_words for select to authenticated using (true);

alter table public.profiles
  add column first_word text,
  add column second_word text,
  -- Tells players with the same words apart. The first one has no number in the name.
  add column name_number integer,
  add column name text generated always as (
    first_word || ' ' || second_word || case when name_number > 1 then ' ' || name_number else '' end
  ) stored unique,
  add constraint complete_name check (num_nulls(first_word, second_word, name_number) in (0, 3)),
  -- Earnings wait at the stall until the owner collects them.
  add column stall_coins integer not null default 0 check (stall_coins >= 0),
  add column last_sale_on date;

-- A bouquet somebody bought stays theirs when its maker deletes the account.
alter table public.bouquets alter column maker drop not null, drop constraint bouquets_maker_fkey,
  add constraint bouquets_maker_fkey foreign key (maker) references public.profiles (id) on delete set null;

alter table public.bouquets
  -- True once a bouquet left its maker. It can never be sold again, not even when it comes back.
  add column passed_on boolean not null default false,
  -- Null when the bouquet is not on the owner's stall.
  add column price integer check (price > 0),
  add constraint only_makers_sell check (price is null or (maker = owner and not passed_on));
create index on public.bouquets (owner) where price is not null;

create function private.stem_value(places text[]) returns integer
language sql stable set search_path = '' as $$
  select sum(plants.sell_price)::integer from unnest(places) as plant join public.plants on plants.id = plant;
$$;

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
    )
  )
  from public.profiles p where p.id = (select auth.uid());
$$;

-- A name is chosen once, because gifts and visitors find players by name.
create function public.choose_name(first_choice text, second_choice text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
begin
  if player.name is not null then
    raise exception 'You already have a name';
  end if;
  if not exists (select from public.name_words where word = first_choice and place = 1)
    or not exists (select from public.name_words where word = second_choice and place = 2) then
    raise exception 'Choose both words from the lists';
  end if;
  -- Two players who choose the same words at once get different numbers.
  perform pg_advisory_xact_lock(hashtextextended(first_choice || ' ' || second_choice, 0));
  update public.profiles set first_word = first_choice, second_word = second_choice, name_number = 1 + (
    select coalesce(max(name_number), 0) from public.profiles where first_word = first_choice and second_word = second_choice
  ) where id = player.id;
  return public.farm_state();
end;
$$;

create function public.list_bouquet(bouquet_id uuid, asking integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  places text[];
  worth integer;
begin
  if player.name is null then
    raise exception 'Choose a name for your stall first';
  end if;
  select slots into places from public.bouquets
    where id = bouquet_id and owner = player.id and not passed_on and price is null;
  if not found then
    raise exception 'You can only sell bouquets you made and still have';
  end if;
  if (select count(*) from public.bouquets where owner = player.id and price is not null) >= 4 then
    raise exception 'Your stall holds 4 bouquets';
  end if;
  worth := private.stem_value(places);
  if asking is null or asking not between worth and worth * 3 then
    raise exception 'The price must be between % and %', worth, worth * 3;
  end if;
  update public.bouquets set price = asking where id = bouquet_id;
  return public.farm_state();
end;
$$;

create function public.unlist_bouquet(bouquet_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
begin
  update public.bouquets set price = null where id = bouquet_id and owner = player.id and price is not null;
  if not found then
    raise exception 'This bouquet is no longer on your stall';
  end if;
  return public.farm_state();
end;
$$;

create function public.buy_bouquet(bouquet_id uuid, expected_price integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  seller_id uuid;
  buyer public.profiles;
begin
  select owner into seller_id from public.bouquets where id = bouquet_id and price is not null;
  if seller_id is null then
    raise exception 'Somebody else just bought this bouquet';
  end if;
  if seller_id = (select auth.uid()) then
    raise exception 'This is your own stall';
  end if;
  -- Always in the same order, so two players who buy from each other never wait for each other forever.
  perform from public.profiles where id in (seller_id, (select auth.uid())) order by id for update;
  buyer := private.lock_player();
  if (select count(*) from public.bouquets where owner = buyer.id) >= 24 then
    raise exception 'You can keep 24 bouquets. Sell one first';
  end if;
  update public.bouquets set owner = buyer.id, price = null, passed_on = true
    where id = bouquet_id and owner = seller_id and price = expected_price;
  if not found then
    raise exception 'This bouquet was sold or has a new price';
  end if;
  perform private.add_coins(buyer.id, -expected_price, 'buy bouquet');
  -- The stall keeps 5%, rounded up. The first sale of each day gives 50 XP.
  update public.profiles set
    stall_coins = stall_coins + expected_price * 95 / 100,
    xp = xp + case when last_sale_on is distinct from current_date then 50 else 0 end,
    last_sale_on = current_date
    where id = seller_id;
  return public.farm_state();
end;
$$;

create function public.collect_stall_coins() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
begin
  perform private.add_coins(player.id, player.stall_coins, 'stall sales');
  update public.profiles set stall_coins = 0 where id = player.id;
  return public.farm_state();
end;
$$;

-- Up to 8 stalls of other players that sell something. A stall asked for by name comes first.
-- shortcut: shuffles every open stall, sample them once there are more than a few thousand
create function public.town_stalls(wanted text default null) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', stall.name, 'avatar', stall.avatar, 'bouquets', stall.bouquets)), '[]')
  from (
    select p.name, p.avatar, (
      select jsonb_agg(jsonb_build_object('id', id, 'wrap', wrap, 'slots', to_jsonb(slots), 'price', price) order by price, id)
      from public.bouquets where owner = p.id and price is not null
    ) as bouquets
    from public.profiles p
    where p.id <> (select auth.uid())
      and exists (select from public.bouquets where owner = p.id and price is not null)
    order by (lower(p.name) = lower(trim(wanted))) desc nulls last, random()
    limit 8
  ) stall;
$$;

-- Bouquets on the stall must be taken down before the flower buyer gets them.
create or replace function public.sell_bouquet(bouquet_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  sold text[];
begin
  delete from public.bouquets
    where id = bouquet_id and owner = player.id and not passed_on and price is null returning slots into sold;
  if not found then
    raise exception 'You can only sell bouquets you made and still have';
  end if;
  perform private.add_coins(player.id, floor(private.stem_value(sold) * 1.5)::integer, 'sell bouquet');
  return public.farm_state();
end;
$$;

revoke execute on function
  private.stem_value(text[]), public.choose_name(text, text), public.list_bouquet(uuid, integer), public.unlist_bouquet(uuid),
  public.buy_bouquet(uuid, integer), public.collect_stall_coins(), public.town_stalls(text)
  from public, anon;
grant execute on function
  public.choose_name(text, text), public.list_bouquet(uuid, integer), public.unlist_bouquet(uuid),
  public.buy_bouquet(uuid, integer), public.collect_stall_coins(), public.town_stalls(text)
  to authenticated;
