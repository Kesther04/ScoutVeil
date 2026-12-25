import "./config/env"; // first: loads .env before anything reads it
import { registerEventSubscribers } from "./infrastructure/events/subscribers";
import { startMonitoring } from "./infrastructure/monitoring";
import { handleShutdown, startBackgroundWork } from "./infrastructure/runtime";

/** Runs the queue workers without the API. Use it with RUN_WORKERS=false on
 *  the API, so that heavy scans can't slow down requests. */
startMonitoring();
registerEventSubscribers();
handleShutdown(startBackgroundWork());
