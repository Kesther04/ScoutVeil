import * as Sentry from "@sentry/node";
import { env } from "../config/env";
import { logger, onErrorLogged } from "../shared/utils/logger";

const FLUSH_LIMIT_MS = 2_000;

/** Turns on error monitoring when SENTRY_DSN is set, and makes sure a crash is
 *  logged in every case. */
export function startMonitoring(): void {
  if (env.SENTRY_DSN) {
    // Without the default integrations, which attach request bodies, headers
    // and outgoing URLs. Only what the logger has already cleaned is sent.
    Sentry.initWithoutDefaultIntegrations({
      dsn: env.SENTRY_DSN,
      environment: env.NODE_ENV,
      integrations: [Sentry.dedupeIntegration()],
      enableRuntimeChannelInjection: false,
    });
    onErrorLogged(reportError);
  }

  process.on("uncaughtException", (error) => void crash("Uncaught exception", error));
  process.on("unhandledRejection", (reason) => void crash("Unhandled rejection", reason));
}

type CleanError = { name?: string; message?: string; stack?: string };

/** Takes the logger's cleaned fields, so secrets are already gone. */
function reportError(message: string, { error, ...extra }: Record<string, unknown>): void {
  const details = error as CleanError | undefined;
  if (!details?.message) {
    Sentry.captureMessage(message, { level: "error", extra });
    return;
  }
  const exception = new Error(details.message);
  exception.name = details.name ?? "Error";
  if (details.stack) exception.stack = details.stack;
  Sentry.captureException(exception, { extra: { ...extra, logMessage: message } });
}

let isCrashing = false;

/** After an error nothing caught, the process can't be trusted to go on. The
 *  host restarts it, and queued scans are picked up again. */
async function crash(message: string, error: unknown): Promise<void> {
  if (isCrashing) return;
  isCrashing = true;
  logger.error(message, { error: error instanceof Error ? error : new Error(String(error)) });
  await flushMonitoring();
  process.exit(1);
}

/** Sends what is still waiting. Call before exiting. */
export async function flushMonitoring(): Promise<void> {
  if (env.SENTRY_DSN) await Sentry.flush(FLUSH_LIMIT_MS).catch(() => undefined);
}
