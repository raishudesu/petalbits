import { createClient } from "@supabase/supabase-js";

/** True when the page was opened from an email link that expired. Read before the client clears the address. */
export const openedBadLink = typeof location !== "undefined" && location.hash.includes("error=");

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);
