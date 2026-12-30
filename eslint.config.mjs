import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const upward = {
  regex: "^@/(app|features)(/|$)",
  message: "Imports go app -> features -> shared, and slices never import each other. See AGENTS.md.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/features/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [
          upward,
          // Allowed: "./file" in the same slice and "../file" at the feature root.
          { regex: "^\\.\\.?/.+/", message: "A slice never imports another slice. See AGENTS.md." },
        ],
      }],
    },
  },
  {
    files: ["src/shared/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [upward] }] },
  },
  globalIgnores([".next/**", "out/**", "next-env.d.ts", "test-results/**"]),
]);

export default eslintConfig;
