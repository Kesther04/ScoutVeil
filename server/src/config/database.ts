import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import ws from "ws";
import { env } from "./env";

/** Neon is reached over its WebSocket driver; any other Postgres (local,
 *  Docker, CI) speaks the normal wire protocol. */
export function createDatabaseAdapter() {
  const { hostname } = new URL(env.DATABASE_URL);

  if (hostname.endsWith(".neon.tech")) {
    neonConfig.webSocketConstructor = ws;
    return new PrismaNeon({ connectionString: env.DATABASE_URL });
  }
  return new PrismaPg({ connectionString: env.DATABASE_URL });
}
