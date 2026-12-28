-- Farming: guests, plots, seeds, stems, coins and levels.
-- The browser can only call the functions at the end of this file. It has no access to player tables.

create schema private;
revoke all on schema private from public;

-- Game numbers. src/shared/game/catalog.ts shows the same numbers, and the database tests compare the two.

create table public.plants (
  id text primary key,
  level smallint not null,
  seed_price integer not null check (seed_price >= 0),
  sell_price integer not null check (sell_price > seed_price),
  grow_minutes numeric not null check (grow_minutes > 0),
  harvest_xp integer not null
);

insert into public.plants (id, level, seed_price, sell_price, grow_minutes, harvest_xp) values
  ('daisy', 1, 0, 5, 2, 2),
  ('babys-breath', 1, 3, 10, 2.5, 2),
  ('fern', 1, 4, 11, 3, 2),
  ('tulip', 2, 10, 21, 5, 3),
  ('waxflower', 3, 15, 31, 8, 4),
  ('sunflower', 4, 25, 50, 15, 5),
  ('carnation', 5, 35, 70, 25, 6),
  ('lavender', 6, 45, 90, 40, 9),
  ('rose', 7, 70, 130, 60, 12),
  ('eucalyptus', 7, 60, 110, 60, 12),
  ('lily', 8, 110, 200, 120, 16),
  ('hydrangea', 9, 170, 300, 240, 20),
  ('peony', 10, 250, 440, 480, 25);

create table public.levels (level smallint primary key, xp integer not null unique);

insert into public.levels (level, xp) values
  (1, 0), (2, 30), (3, 300), (4, 900), (5, 2000), (6, 3600), (7, 5900), (8, 9000), (9, 13000), (10, 18000);

create table public.plot_prices (number smallint primary key, price integer not null check (price > 0));

insert into public.plot_prices (number, price) values
  (7, 50), (8, 75), (9, 100), (10, 150), (11, 200), (12, 300), (13, 400), (14, 550), (15, 750), (16, 1000), (17, 1400),
  (18, 1900), (19, 2600), (20, 3500), (21, 4700), (22, 6300), (23, 8500), (24, 11500);

-- Players.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  coins integer not null default 20 check (coins >= 0),
  xp integer not null default 0 check (xp >= 0),
  created_at timestamptz not null default now()
);

create table public.plots (
  owner uuid not null references public.profiles (id) on delete cascade,
  number smallint not null check (number between 1 and 24),
  plant text references public.plants (id),
  planted_at timestamptz,
  ready_at timestamptz,
  watered boolean not null default false,
  primary key (owner, number),
  check ((plant is null) = (planted_at is null) and (plant is null) = (ready_at is null))
);

create table public.inventory (
  owner uuid not null references public.profiles (id) on delete cascade,
  plant text not null references public.plants (id),
  seeds integer not null default 0 check (seeds >= 0),
  stems integer not null default 0 check (stems >= 0),
  primary key (owner, plant)
);

-- Every coin a player gains or spends after the starting coins.
create table public.coin_ledger (
  id bigint generated always as identity primary key,
  owner uuid not null references public.profiles (id) on delete cascade,
  amount integer not null check (amount <> 0),
  reason text not null,
  created_at timestamptz not null default now()
);
create index on public.coin_ledger (owner, created_at);

alter table public.plants enable row level security;
alter table public.levels enable row level security;
alter table public.plot_prices enable row level security;
alter table public.profiles enable row level security;
alter table public.plots enable row level security;
alter table public.inventory enable row level security;
alter table public.coin_ledger enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.plants, public.levels, public.plot_prices to authenticated;
create policy "Everyone can read the game numbers" on public.plants for select to authenticated using (true);
create policy "Everyone can read the game numbers" on public.levels for select to authenticated using (true);
create policy "Everyone can read the game numbers" on public.plot_prices for select to authenticated using (true);

-- Helpers.

create function private.create_farm() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.plots (owner, number) select new.id, n from generate_series(1, 6) n;
  return new;
end;
$$;

create trigger create_farm after insert on auth.users for each row execute function private.create_farm();

-- Locks the player, so two actions of one player never run at the same time.
create function private.lock_player() returns public.profiles
language plpgsql set search_path = '' as $$
declare
  player public.profiles;
begin
  select * into player from public.profiles where id = (select auth.uid()) for update;
  if not found then
    raise exception 'Your farm was not found';
  end if;
  return player;
end;
$$;

create function private.level_of(player public.profiles) returns smallint
language sql stable set search_path = '' as $$
  select max(level) from public.levels where xp <= player.xp;
$$;

create function private.add_coins(player_id uuid, amount integer, reason text) returns void
language plpgsql set search_path = '' as $$
begin
  if amount = 0 then
    return;
  end if;
  update public.profiles set coins = coins + amount where id = player_id and coins + amount >= 0;
  if not found then
    raise exception 'You need more coins';
  end if;
  insert into public.coin_ledger (owner, amount, reason) values (player_id, amount, reason);
end;
$$;

create function private.check_quantity(quantity integer) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if quantity is null or quantity not between 1 and 999 then
    raise exception 'Choose between 1 and 999';
  end if;
end;
$$;

-- Functions the browser calls. Each one returns the whole farm after the change. Times are milliseconds since 1970.

create function public.farm_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'now', floor(extract(epoch from clock_timestamp()) * 1000),
    'coins', p.coins,
    'xp', p.xp,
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
    )
  )
  from public.profiles p where p.id = (select auth.uid());
$$;

create function public.buy_seeds(plant_id text, quantity integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  wanted public.plants;
begin
  perform private.check_quantity(quantity);
  select * into wanted from public.plants where id = plant_id;
  if not found then
    raise exception 'That seed does not exist';
  end if;
  if private.level_of(player) < wanted.level then
    raise exception 'This seed unlocks at level %', wanted.level;
  end if;
  perform private.add_coins(player.id, -wanted.seed_price * quantity, 'buy seeds: ' || plant_id);
  insert into public.inventory as i (owner, plant, seeds) values (player.id, plant_id, quantity)
    on conflict (owner, plant) do update set seeds = i.seeds + excluded.seeds;
  return public.farm_state();
end;
$$;

create function public.plant_seed(plot integer, plant_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
begin
  update public.inventory set seeds = seeds - 1 where owner = player.id and plant = plant_id and seeds > 0;
  if not found then
    raise exception 'You have no seeds of this plant';
  end if;
  update public.plots
    set plant = plant_id, planted_at = now(), watered = false,
        ready_at = now() + (select grow_minutes from public.plants where id = plant_id) * interval '1 minute'
    where owner = player.id and number = plot and plant is null;
  if not found then
    raise exception 'This plot is not free';
  end if;
  return public.farm_state();
end;
$$;

-- Watering works once per planting and removes a quarter of the remaining time.
create function public.water_plot(plot integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
begin
  update public.plots set watered = true, ready_at = now() + (ready_at - now()) * 0.75
    where owner = player.id and number = plot and ready_at > now() and not watered;
  if not found then
    raise exception 'This plot needs no water';
  end if;
  return public.farm_state();
end;
$$;

create function public.harvest_plot(plot integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  harvested text;
begin
  select plant into harvested from public.plots
    where owner = player.id and number = plot and ready_at <= clock_timestamp();
  if harvested is null then
    raise exception 'This plot is not ready';
  end if;
  update public.plots set plant = null, planted_at = null, ready_at = null, watered = false
    where owner = player.id and number = plot;
  insert into public.inventory as i (owner, plant, stems) values (player.id, harvested, 1)
    on conflict (owner, plant) do update set stems = i.stems + 1;
  update public.profiles set xp = xp + (select harvest_xp from public.plants where id = harvested) where id = player.id;
  return public.farm_state();
end;
$$;

create function public.sell_stems(plant_id text, quantity integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
begin
  perform private.check_quantity(quantity);
  update public.inventory set stems = stems - quantity where owner = player.id and plant = plant_id and stems >= quantity;
  if not found then
    raise exception 'You do not have that many stems';
  end if;
  perform private.add_coins(
    player.id, (select sell_price from public.plants where id = plant_id) * quantity, 'sell stems: ' || plant_id);
  return public.farm_state();
end;
$$;

create function public.buy_plot() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  next_plot public.plot_prices;
begin
  select * into next_plot from public.plot_prices
    where number = (select max(number) + 1 from public.plots where owner = player.id);
  if not found then
    raise exception 'You own every plot';
  end if;
  perform private.add_coins(player.id, -next_plot.price, 'buy plot ' || next_plot.number);
  insert into public.plots (owner, number) values (player.id, next_plot.number);
  return public.farm_state();
end;
$$;

revoke execute on all functions in schema public, private from public, anon, authenticated;
grant execute on function
  public.farm_state(), public.buy_seeds(text, integer), public.plant_seed(integer, text), public.water_plot(integer),
  public.harvest_plot(integer), public.sell_stems(text, integer), public.buy_plot()
  to authenticated;
