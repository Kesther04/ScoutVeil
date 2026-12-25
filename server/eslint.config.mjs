import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores(["dist"]),
  {
    files: ["**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended, prettier],
    languageOptions: { globals: globals.node },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/no-namespace": ["error", { allowDeclarations: true }],
    },
  },
  {
    // OSINT is passive: it only reads what public sources already published.
    files: ["src/modules/osint/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "Read from an osintSources entry instead." },
        { name: "WebSocket", message: "Read from an osintSources entry instead." },
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex:
                "^(node:)?(net|tls|dgram|dns|http|https|http2|child_process)(/|$)|^(axios|undici|playwright)|scraper/(?!url-guard)|website\\.scraper",
              message: "OSINT never contacts a competitor's servers. Use osintSources.",
            },
          ],
        },
      ],
    },
  },
]);
