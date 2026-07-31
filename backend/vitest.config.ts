import { defineConfig } from "vitest/config";

export default defineConfig({
  // Inline (empty) postcss config so Vite doesn't search parent directories
  // for one — this is a pure Node/TS backend project with no CSS, but a
  // stray postcss.config.mjs elsewhere on this machine's D: drive root would
  // otherwise be picked up by Vite's upward config search.
  css: { postcss: { plugins: [] } },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
    passWithNoTests: true,
  },
});
