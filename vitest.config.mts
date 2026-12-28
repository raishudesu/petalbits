import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const resolve = { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } };

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", include: ["src/**/*.test.ts"] } },
      // Needs the local Supabase.
      { resolve, test: { name: "db", include: ["tests/**/*.test.ts"] } },
    ],
  },
});
