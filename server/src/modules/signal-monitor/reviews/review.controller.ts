import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { reviewService } from "./review.service";
import { REVIEW_SOURCES } from "./review.types";

const listQuery = z.object({
  competitorId: z.string().optional(),
  source: z.enum(REVIEW_SOURCES).optional(),
  tone: z.enum(["positive", "negative"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
const summaryQuery = z.object({ competitorId: z.string().optional() });

export const reviewController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { limit, offset, ...filter } = parseQuery(listQuery, req);
    const page = await reviewService.listReviews({ organizationId, ...filter }, { limit, offset });
    res.json({ data: page });
  },

  async summary(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { competitorId } = parseQuery(summaryQuery, req);
    res.json({ data: await reviewService.getSummaries(organizationId, competitorId) });
  },
};
