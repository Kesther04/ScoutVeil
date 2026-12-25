import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { socialService } from "./social.service";
import { SOCIAL_PLATFORMS } from "./social.types";

const listQuery = z.object({
  competitorId: z.string().optional(),
  platform: z.enum(SOCIAL_PLATFORMS).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
const summaryQuery = z.object({ competitorId: z.string().optional() });

export const socialController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { limit, offset, ...filter } = parseQuery(listQuery, req);
    const page = await socialService.listPosts({ organizationId, ...filter }, { limit, offset });
    res.json({ data: page });
  },

  async summary(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { competitorId } = parseQuery(summaryQuery, req);
    res.json({ data: await socialService.getSummary(organizationId, competitorId) });
  },
};
