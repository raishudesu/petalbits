-- Free seeds have a daily limit, the same as FREE_SEEDS_A_DAY in src/shared/game/catalog.ts. The day changes at 00:00 UTC.

alter table public.profiles
  add column free_seeds integer not null default 0,
  add column free_seeds_on date;

create function private.free_seeds_left(player public.profiles) returns integer
language sql stable set search_path = '' as $$
  select 10 - case when player.free_seeds_on = current_date then player.free_seeds else 0 end;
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
    'freeSeedsLeft', private.free_seeds_left(p),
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

create or replace function public.buy_seeds(plant_id text, quantity integer) returns jsonb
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
  if wanted.seed_price = 0 then
    if quantity > private.free_seeds_left(player) then
      raise exception 'You have % free seeds left today', private.free_seeds_left(player);
    end if;
    update public.profiles set
      free_seeds = quantity + case when free_seeds_on = current_date then free_seeds else 0 end,
      free_seeds_on = current_date
    where id = player.id;
  end if;
  perform private.add_coins(player.id, -wanted.seed_price * quantity, 'buy seeds: ' || plant_id);
  insert into public.inventory as i (owner, plant, seeds) values (player.id, plant_id, quantity)
    on conflict (owner, plant) do update set seeds = i.seeds + excluded.seeds;
  return public.farm_state();
end;
$$;
