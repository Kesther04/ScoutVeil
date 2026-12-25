import { env } from "../../config/env";
import { getLogContext } from "./log-context";

const LEVELS = ["debug", "info", "warn", "error"] as const;
type Level = (typeof LEVELS)[number];
type LogMeta = Record<string, unknown>;

const REDACTED = "[redacted]";
const SECRET_KEY = /pass(word|wd)|secret|token|authorization|cookie|api_?-?key|credential/i;
const MAX_DEPTH = 5;

/** The user and password of a connection string or proxy address. */
const hideUrlCredentials = (text: string) =>
  text.replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, `$1${REDACTED}@`);

/** Also hides keys sent in a query string, which HTTP errors like to quote. */
const hideSecrets = (text: string) =>
  hideUrlCredentials(text)
    .replace(/([?&][^=&\s]*(?:key|token|secret)=)[^&\s"']+/gi, `$1${REDACTED}`)
    .replace(/(\bBearer\s+)[\w.~+/=-]+/gi, `$1${REDACTED}`);

/** Reduces errors to plain fields. Driver errors carry sockets, connection
 *  strings and circular references that must never reach the logs. */
function describeError(error: Error, depth: number): LogMeta {
  const { code, cause } = error as { code?: unknown; cause?: unknown };
  return {
    name: error.name,
    message: hideSecrets(String(error.message)),
    ...(code ? { code: String(code) } : {}),
    ...(error.stack ? { stack: hideSecrets(error.stack) } : {}),
    ...(cause instanceof Error && depth < MAX_DEPTH
      ? { cause: describeError(cause, depth + 1) }
      : {}),
  };
}

function clean(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return hideSecrets(value);
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Error) return describeError(value, depth);
  if (value instanceof Date || value === null || typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return "[nested]";
  if (Array.isArray(value)) return value.map((item) => clean(item, depth + 1));
  return cleanFields(value as LogMeta, depth + 1);
}

function cleanFields(fields: LogMeta, depth = 0): LogMeta {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [
      key,
      typeof value === "string" && SECRET_KEY.test(key) ? REDACTED : clean(value, depth),
    ])
  );
}

/** One JSON object per line, which log services can search by field. */
function toJsonLine(level: Level, message: string, fields: LogMeta): string {
  return JSON.stringify({ time: new Date().toISOString(), level, message, ...fields });
}

/** Easier on the eyes while developing. */
function toReadableLine(level: Level, message: string, fields: LogMeta): string {
  const { error, ...rest } = fields as LogMeta & { error?: LogMeta };
  const details = Object.entries(rest)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ` ${key}=${typeof value === "string" ? value : JSON.stringify(value)}`);
  const time = new Date().toTimeString().slice(0, 8);
  const trace = error ? `\n  ${error.stack ?? error.message ?? JSON.stringify(error)}` : "";
  return `${time} ${level.toUpperCase().padEnd(5)} ${message}${details.join("")}${trace}`;
}

export function formatLine(level: Level, message: string, meta: LogMeta, asJson: boolean): string {
  const fields = cleanFields({ ...getLogContext(), ...meta });
  const text = hideUrlCredentials(message);
  return asJson ? toJsonLine(level, text, fields) : toReadableLine(level, text, fields);
}

type ErrorListener = (message: string, meta: LogMeta) => void;
let errorListener: ErrorListener | undefined;

/** Error monitoring hooks in here, so everything logged as an error is
 *  reported without each call site having to remember to. */
export function onErrorLogged(listener: ErrorListener | undefined): void {
  errorListener = listener;
}

function write(level: Level, message: string, meta: LogMeta = {}): void {
  if (LEVELS.indexOf(level) < LEVELS.indexOf(env.LOG_LEVEL)) return;
  const line = formatLine(level, message, meta, env.NODE_ENV === "production");
  (level === "error" || level === "warn" ? process.stderr : process.stdout).write(`${line}\n`);
}

export const logger = {
  debug: (message: string, meta?: LogMeta) => write("debug", message, meta),
  info: (message: string, meta?: LogMeta) => write("info", message, meta),
  /** Expected trouble that handles itself, such as a site turning us away. */
  warn: (message: string, meta?: LogMeta) => write("warn", message, meta),
  /** Something a person should look at. Also sent to error monitoring. */
  error(message: string, meta: LogMeta = {}): void {
    write("error", message, meta);
    errorListener?.(message, cleanFields({ ...getLogContext(), ...meta }));
  },
};
