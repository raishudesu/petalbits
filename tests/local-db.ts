import { execFileSync } from "node:child_process";

/** Runs SQL as the owner of the local database. Tests use it to skip waiting times and to give coins. */
export function sql(statement: string): string {
  return execFileSync(
    "docker", ["exec", "supabase_db_petalbits", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-Atc", statement],
    { encoding: "utf8" },
  ).trim();
}

/** Moves a player's plants into the past, so they are ready now. */
export const finishGrowing = (playerId: string) =>
  sql(`update public.plots set planted_at = planted_at - interval '1 day', ready_at = now() - interval '1 second'
       where owner = '${playerId}' and plant is not null`);
