import { createClient } from "@supabase/supabase-js";
import type { Farm } from "@/shared/game/farm-store";
import { sql } from "./local-db";

process.loadEnvFile(".env.local");

/** A new player with their own farm. */
export async function newGuest() {
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  const call = (name: string, args?: object) => client.rpc(name, args);
  return {
    client, call, id: data.user!.id,
    /** Calls a function that must work. */
    async act(name: string, args?: object) {
      const { data: farm, error: problem } = await call(name, args);
      if (problem) throw problem;
      return farm as Farm;
    },
  };
}

/** A guest with stems of every plant. */
export async function florist(stems = 20) {
  const guest = await newGuest();
  sql(`insert into public.inventory (owner, plant, stems) select '${guest.id}', id, ${stems} from public.plants`);
  return guest;
}

const none = null;
/** Stems worth 52 coins. */
export const SMALL = ["fern", none, none, none, "daisy", "daisy", "waxflower", none, none, none, none, none, none, none];
