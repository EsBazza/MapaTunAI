import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Playwright output and throwaway capture scripts
    "e2e/.results/**",
    "e2e/.report/**",
    // Vendored tool scripts (the impeccable skill) and local, untracked agent tooling: not our code
    ".claude/**",
    ".github/modernize/**",
  ]),
]);

export default eslintConfig;
