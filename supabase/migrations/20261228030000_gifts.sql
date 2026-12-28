-- Gifts: to a player's mailbox, or to a link that anybody can open.

create table public.gifts (
  -- Random, so nobody can guess the link.
  id uuid primary key default gen_random_uuid(),
  sender uuid references public.profiles (id) on delete set null,
  -- Null for a link.
  recipient uuid references public.profiles (id) on delete cascade,
  is_link boolean not null,
  -- Copies, so the gift stays the same when the sender changes the look or leaves.
  sender_name text,
  avatar jsonb,
  wrap text not null,
  slots text[] not null,
  background text not null check (background in ('blush', 'lilac', 'butter', 'mint', 'sky')),
  -- Fixed greetings only, see src/shared/game/gifts.ts.
  greeting text not null check (greeting in (
    'just-because', 'thinking', 'thanks', 'birthday', 'love', 'congratulations', 'good-luck', 'get-well', 'miss-you', 'sorry'
  )),
  created_at timestamptz not null default now(),
  check (is_link = (recipient is null))
);
create index on public.gifts (recipient, created_at desc) where recipient is not null;
create index on public.gifts (sender, created_at desc) where is_link;
create index on public.profiles (lower(name));

alter table public.gifts enable row level security;
revoke all on public.gifts from anon, authenticated;

create function private.gift_card(gift public.gifts) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', gift.id, 'from', gift.sender_name, 'avatar', gift.avatar, 'wrap', gift.wrap, 'slots', to_jsonb(gift.slots),
    'background', gift.background, 'greeting', gift.greeting
  );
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
    ),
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

-- Without a recipient name, the gift becomes a link.
create function public.send_gift(bouquet_id uuid, backdrop text, message text, recipient_name text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles;
  friend_id uuid;
  given public.bouquets;
begin
  if recipient_name is not null then
    select id into friend_id from public.profiles where lower(name) = lower(trim(recipient_name));
    if friend_id is null then
      raise exception 'Nobody has this name. Check the spelling and the number';
    end if;
    if friend_id = (select auth.uid()) then
      raise exception 'This is your own name';
    end if;
    -- Always in the same order, so two players who send each other gifts never wait for each other forever.
    perform from public.profiles where id in (friend_id, (select auth.uid())) order by id for update;
    if (select count(*) from public.gifts where recipient = friend_id) >= 50 then
      raise exception 'Their mailbox is full. Try again later';
    end if;
  end if;
  player := private.lock_player();
  delete from public.bouquets where id = bouquet_id and owner = player.id and price is null returning * into given;
  if not found then
    raise exception 'You can only give bouquets you have and that are not on your stall';
  end if;
  insert into public.gifts (sender, recipient, is_link, sender_name, avatar, wrap, slots, background, greeting)
    values (player.id, friend_id, friend_id is null, player.name, player.avatar, given.wrap, given.slots, backdrop, message);
  return public.farm_state();
end;
$$;

-- Moves the bouquet from the mailbox to the player's own bouquets.
create function public.open_gift(gift_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
  opened public.gifts;
begin
  if (select count(*) from public.bouquets where owner = player.id) >= 24 then
    raise exception 'You can keep 24 bouquets. Sell or give one first';
  end if;
  delete from public.gifts where id = gift_id and recipient = player.id returning * into opened;
  if not found then
    raise exception 'This gift is no longer in your mailbox';
  end if;
  insert into public.bouquets (owner, wrap, slots, passed_on) values (player.id, opened.wrap, opened.slots, true);
  return public.farm_state();
end;
$$;

-- For everybody, also without an account. Only somebody who has the link knows the ID.
create function public.gift_by_link(gift_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.gift_card(g) from public.gifts g where g.id = gift_id and g.is_link;
$$;

revoke execute on function
  private.gift_card(public.gifts), public.send_gift(uuid, text, text, text), public.open_gift(uuid), public.gift_by_link(uuid)
  from public, anon;
grant execute on function public.send_gift(uuid, text, text, text), public.open_gift(uuid) to authenticated;
grant execute on function public.gift_by_link(uuid) to anon, authenticated;
