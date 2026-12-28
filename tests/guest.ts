import { createClient } from "@supabase/supabase-js";
import type { Farm } from "@/shared/game/farm-store";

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
