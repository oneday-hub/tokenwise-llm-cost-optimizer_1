import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  // Vite 7 uses Oxc for JSX transformation.
  // Keep this separate from Next.js tsconfig.json.
  oxc: {
    jsx: {
      runtime: "automatic",
      importSource: "react",
    },
  },

  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    globals: true,
  },

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});