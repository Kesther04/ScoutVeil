import type { Request, Response } from "express";
import { z } from "zod";
import { enqueueDigests } from "../../../infrastructure/queues/digest.queue";
import { AppError } from "../../../shared/utils/appError";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { digestService } from "./digest.service";

const issueQuery = z.object({
  periodEnd: z.iso
    .datetime()
    .transform((value) => new Date(value))
    .optional(),
});

export const digestController = {
  async getIssue(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { periodEnd } = parseQuery(issueQuery, req);
    res.json({ data: await digestService.getIssue(organizationId, periodEnd) });
  },

  /** Answers right away. The digests appear one by one as they're written. */
  async create(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { period, count } = await digestService.planExtra(organizationId);
    const isQueued = await enqueueDigests({
      organizationId,
      periodEnd: period.end.toISOString(),
      sendEmail: false,
    });
    if (!isQueued) throw new AppError("Couldn't start the digest. Try again in a moment.", 503);
    res.status(202).json({ data: { periodEnd: period.end.toISOString(), count } });
  },
};
