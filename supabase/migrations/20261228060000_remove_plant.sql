-- Digs up a growing plant. The seed is lost. A ready plant is refused, because it may have ripened while the player decided.
create function public.remove_plant(plot integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player public.profiles := private.lock_player();
begin
  if exists (select from public.plots where owner = player.id and number = plot and ready_at <= clock_timestamp()) then
    raise exception 'This plant is ready. Harvest it instead';
  end if;
  update public.plots set plant = null, planted_at = null, ready_at = null, watered = false
    where owner = player.id and number = plot and plant is not null;
  if not found then
    raise exception 'Nothing grows here';
  end if;
  return public.farm_state();
end;
$$;

revoke execute on function public.remove_plant(integer) from public, anon;
grant execute on function public.remove_plant(integer) to authenticated;
