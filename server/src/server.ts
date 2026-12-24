import app from "./app";
import { env } from "./config/env";
import { initScheduler } from "./config/scheduler";
import { logger } from "./shared/utils/logger";

initScheduler();

app.listen(env.PORT, () => {
  logger.info(`Server running on http://localhost:${env.PORT}`);
});
