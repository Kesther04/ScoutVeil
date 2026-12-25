import { env } from "./config/env"; // first: loads .env before anything reads it
import app from "./app";
import { registerEventSubscribers } from "./infrastructure/events/subscribers";
import { startMonitoring } from "./infrastructure/monitoring";
import { handleShutdown, startBackgroundWork } from "./infrastructure/runtime";
import { logger } from "./shared/utils/logger";

startMonitoring();
registerEventSubscribers();
const workers = env.RUN_WORKERS ? startBackgroundWork() : [];

const server = app.listen(env.PORT, () => {
  logger.info(`Server running on http://localhost:${env.PORT}`);
});

handleShutdown(
  workers,
  () =>
    new Promise((resolve) => {
      server.close(() => resolve());
      server.closeIdleConnections();
    })
);
