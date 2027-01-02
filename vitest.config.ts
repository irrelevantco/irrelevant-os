import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    server: { deps: { inline: ["@neon/auth"] } },
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
