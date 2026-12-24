import { PrismaClient, type Prisma } from "@prisma/client";
import { createDatabaseAdapter } from "../../config/database";

declare global {
  var __prisma: PrismaClient | undefined;
}

export const prisma = global.__prisma ?? new PrismaClient({ adapter: createDatabaseAdapter() });

if (process.env.NODE_ENV !== "production") {
  global.__prisma = prisma;
}

/** The regular client or an open transaction, for repository functions that
 *  need to take part in a caller's transaction. */
export type DbClient = PrismaClient | Prisma.TransactionClient;
