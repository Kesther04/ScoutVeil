import { logger } from "../../shared/utils/logger";
import { activeScanTypes } from "../jobs";
import { enqueueScan } from "../queues/scan-dispatcher";
import { enqueueThreatScore } from "../queues/threat-score.queue";
import { alertRaised } from "./alert.events";
import { competitorCreated, profilesChanged } from "./competitor.events";
import { signalDetected } from "./signal.events";

/** Everything that reacts to an event, in one place. Called once per process. */
export function registerEventSubscribers(): void {
  // Tracking starts the moment a competitor is added.
  competitorCreated.on(async ({ competitorId, organizationId }) => {
    for (const scanType of activeScanTypes) {
      await enqueueScan({ competitorId, organizationId, scanType, urgent: true });
    }
  });

  // What the scans of those pages were waiting for.
  profilesChanged.on(async (competitor) => {
    await enqueueScan({ ...competitor, scanType: "review-scan", urgent: true });
    await enqueueScan({ ...competitor, scanType: "social-scan", urgent: true });
  });

  signalDetected.on(({ competitorId }) => enqueueThreatScore(competitorId));

  signalDetected.on((signal) => {
    if (signal.severity === "HIGH" || signal.severity === "CRITICAL") alertRaised.emit({ signal });
  });

  // The alerts module will subscribe here to deliver by email and in-app.
  alertRaised.on(({ signal }) => {
    logger.info("High priority signal", {
      competitorId: signal.competitorId,
      summary: signal.summary,
    });
  });
}
