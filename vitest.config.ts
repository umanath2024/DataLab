import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/**/*.test.ts", "tests/unit/**/*.test.ts", "supabase/seed/**/*.test.ts", "supabase/tests/**/*.test.ts"],
    environment: "node",
  },
});
