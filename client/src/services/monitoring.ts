const dsn = import.meta.env.VITE_SENTRY_DSN;

/** Error monitoring, downloaded only when a DSN is set. Leaves out the
 *  integrations that record page addresses, clicks and requests, because a
 *  password reset link carries its token in the address. */
const sentry = dsn
  ? import("@sentry/browser").then((module) => {
      module.init({
        dsn,
        environment: import.meta.env.MODE,
        defaultIntegrations: false,
        integrations: [
          module.globalHandlersIntegration(),
          module.linkedErrorsIntegration(),
          module.dedupeIntegration(),
        ],
      });
      return module;
    })
  : null;
// A blocked download must not become an error of its own
sentry?.catch(() => undefined);

/** Reports an error that was caught, so it isn't lost. */
export function reportError(error: unknown): void {
  sentry
    ?.then((module) => module.captureException(error, { tags: { page: window.location.pathname } }))
    .catch(() => undefined);
}
