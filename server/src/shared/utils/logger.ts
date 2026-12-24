/** Minimal structured console logger. Swap for pino/winston later without
 *  touching call sites, since everything goes through this module. */
type LogMeta = Record<string, unknown>;

/** Reduces errors to plain fields. Driver errors carry sockets, connection
 *  strings and circular references that must never reach the logs. */
function clean(meta?: LogMeta): LogMeta | "" {
  if (!meta) return "";
  return Object.fromEntries(
    Object.entries(meta).map(([key, value]) => {
      if (!(value instanceof Error)) return [key, value];
      const code = (value as { code?: unknown }).code;
      return [key, { name: value.name, message: value.message, ...(code ? { code } : {}) }];
    })
  );
}

const timestamp = () => new Date().toISOString();

export const logger = {
  info(message: string, meta?: LogMeta): void {
    console.log(`[${timestamp()}] INFO  ${message}`, clean(meta));
  },
  warn(message: string, meta?: LogMeta): void {
    console.warn(`[${timestamp()}] WARN  ${message}`, clean(meta));
  },
  error(message: string, meta?: LogMeta): void {
    console.error(`[${timestamp()}] ERROR ${message}`, clean(meta));
  },
};
