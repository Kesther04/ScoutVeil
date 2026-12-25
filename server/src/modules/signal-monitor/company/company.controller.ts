import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { companyService } from "./company.service";
import { COMPANY_NEWS_TYPES } from "./company.types";

const listQuery = z.object({
  competitorId: z.string().optional(),
  type: z.enum(COMPANY_NEWS_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
const summaryQuery = z.object({ competitorId: z.string().optional() });

export const companyController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { limit, offset, ...filter } = parseQuery(listQuery, req);
    const page = await companyService.listNews({ organizationId, ...filter }, { limit, offset });
    res.json({ data: page });
  },

  async summary(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { competitorId } = parseQuery(summaryQuery, req);
    res.json({ data: await companyService.getSummary(organizationId, competitorId) });
  },
};
