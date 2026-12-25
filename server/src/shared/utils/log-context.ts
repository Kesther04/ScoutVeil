import { AsyncLocalStorage } from "async_hooks";

/** Fields every log line gets while handling one request or job, so that all
 *  lines about it can be found together. */
export type LogContext = Record<string, string | number | undefined>;

const storage = new AsyncLocalStorage<LogContext>();

export const getLogContext = (): LogContext => storage.getStore() ?? {};

export function runWithLogContext<T>(context: LogContext, run: () => T): T {
  return storage.run({ ...getLogContext(), ...context }, run);
}
