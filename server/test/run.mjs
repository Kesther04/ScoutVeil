// Runs the test suite against a throwaway local database and Redis.
//   npm test                      everything
//   npm test -- test/diff.test.ts one file
// Defaults match docker-compose.yml. Override with TEST_DATABASE_URL and
// TEST_REDIS_URL.
import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? "postgresql://scoutveil:scoutveil@localhost:5433/scoutveil_test";
const redisUrl = process.env.TEST_REDIS_URL ?? "redis://localhost:6380/1";

// The suite writes and deletes data. Never let it near a hosted database.
for (const url of [databaseUrl, redisUrl]) {
  if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
    console.error("Tests only run against a local database and Redis.");
    process.exit(1);
  }
}

const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: databaseUrl,
  DIRECT_URL: databaseUrl,
  REDIS_URL: redisUrl,
  JWT_ACCESS_SECRET: "test-access-secret-test-access-secret",
  JWT_REFRESH_SECRET: "test-refresh-secret-test-refresh-secret",
  GOOGLE_CLIENT_ID: "test-client-id",
  FRONTEND_URL: "http://localhost:5173",
  // Set explicitly so nothing from a developer's .env leaks in.
  COOKIE_SECURE: "false",
  RESEND_API_KEY: "",
  GROQ_API_KEY: "",
  GROQ_MODEL: "openai/gpt-oss-20b",
  BUILTWITH_API_KEY: "",
  TRUSTPILOT_API_KEY: "",
  X_BEARER_TOKEN: "",
  SENTRY_DSN: "",
  LOG_LEVEL: "error",
  SCRAPER_PROXIES: "",
  SCRAPER_ALLOW_PRIVATE_HOSTS: "false",
};

const run = (command, args) => {
  const { status } = spawnSync(command, args, { env, stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
};

run("npx", ["prisma", "migrate", "deploy"]);
const files = process.argv.slice(2);
run("node", [
  "--require",
  "ts-node/register/transpile-only",
  "--test",
  // The files share one database, and a scheduler sweep covers all of it
  "--test-concurrency=1",
  ...(files.length ? files : globSync("test/**/*.test.ts")),
]);
