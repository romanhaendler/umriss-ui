import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { ownStyles } from "../../scripts/styles/ownStyles.ts";
import { fileURLToPath } from "node:url";

/* The same time zone as in @umriss-ui/core: the formats of the language seam
   hang on it. */
process.env.TZ = "Europe/Berlin";

export default defineConfig({
  plugins: [react(), ownStyles()],
  resolve: {
    /* The tests run against the source of @umriss-ui/core - for the same
       reason as the typecheck (tsconfig.json). */
    /* Anchored patterns, and the subpath first: a bare string alias also
       matches everything under it, and would rewrite `@umriss-ui/core/wording/
       de` into a path inside `index.ts`. */
    alias: [
      {
        find: /^@umriss-ui\/core\/wording\/de$/,
        replacement: fileURLToPath(new URL("../core/src/lib/language/de.ts", import.meta.url)),
      },
      {
        find: /^@umriss-ui\/core$/,
        replacement: fileURLToPath(new URL("../core/src/index.ts", import.meta.url)),
      },
      {
        find: /^@umriss-ui\/table$/,
        replacement: fileURLToPath(new URL("../table/src/index.ts", import.meta.url)),
      },
    ],
    dedupe: ["react", "react-dom"],
  },
  test: {
    environment: "node", // jsdom tests annotate themselves with // @vitest-environment jsdom
    include: ["tests-unit/**/*.test.{ts,tsx}"],
    setupFiles: ["../demo/tests-support/setup.ts"],
    css: true,
    /* The flood example renders a thousand rows without virtualising them, on
       purpose; in jsdom that takes about two seconds alone and more than
       vitest's five while every package's suite runs at once. */
    testTimeout: 30_000,
  },
});
