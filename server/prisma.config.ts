import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "ts-node --transpile-only prisma/seed.ts",
  },
  datasource: {
    // Migrations take advisory locks, which don't work through a connection
    // pooler, so prefer the direct URL whenever there is one.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
