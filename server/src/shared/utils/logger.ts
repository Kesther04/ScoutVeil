// /**
//  * You likely already have this in shared/utils/logger.ts per your structure —
//  * only drop this in if it doesn't exist yet. Swap for pino/winston later
//  * without touching call sites.
//  */
// export const logger = {
//   info: (...args: unknown[]) => console.log("[info]", ...args),
//   warn: (...args: unknown[]) => console.warn("[warn]", ...args),
//   error: (...args: unknown[]) => console.error("[error]", ...args),
// };

// src/shared/utils/logger.ts

/** Minimal structured console logger. Swap for pino/winston later without
 *  touching call sites — everything goes through this module. */
type LogMeta = Record<string, unknown>;

function timestamp(): string {
  return new Date().toISOString();
}

export const logger = {
  info(message: string, meta?: LogMeta): void {
    console.log(`[${timestamp()}] INFO  ${message}`, meta ?? "");
  },
  warn(message: string, meta?: LogMeta): void {
    console.warn(`[${timestamp()}] WARN  ${message}`, meta ?? "");
  },
  error(message: string, meta?: LogMeta): void {
    console.error(`[${timestamp()}] ERROR ${message}`, meta ?? "");
  },
};
