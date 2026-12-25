import { logger } from "../../shared/utils/logger";
import { defineQueue } from "./connection";

/** Without an organization: the weekly round, which queues one job for each. */
export type DigestJobData = {
  organizationId?: string;
  /** ISO time. */
  periodEnd?: string;
  sendEmail?: boolean;
};

export const DIGEST_QUEUE = "digest";
export const getDigestQueue = defineQueue<DigestJobData>(DIGEST_QUEUE);

/** Queues one organization's digests, once per period and organization.
 *  Returns whether that worked. */
export async function enqueueDigests(data: Required<DigestJobData>): Promise<boolean> {
  try {
    await getDigestQueue().add("organization", data, {
      // Asking twice in a row changes nothing while the first is at work
      deduplication: {
        id: `${data.organizationId}-${data.sendEmail ? Date.parse(data.periodEnd) : "extra"}`,
      },
    });
    return true;
  } catch (error) {
    logger.error("Couldn't queue digests", { organizationId: data.organizationId, error });
    return false;
  }
}
