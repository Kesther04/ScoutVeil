import type { Request, Response } from "express";
import { z } from "zod";
import { DEPARTMENTS } from "../../../shared/constants/departments";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { jobService } from "./job.service";
import { UNSORTED } from "./job.trends";

const listQuery = z.object({
  competitorId: z.string().optional(),
  department: z.enum([...DEPARTMENTS, UNSORTED]).optional(),
  status: z.enum(["open", "closed"]).default("open"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
const mixQuery = z.object({ competitorId: z.string().optional() });

export const jobController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { limit, offset, ...filter } = parseQuery(listQuery, req);
    const page = await jobService.listPostings({ organizationId, ...filter }, { limit, offset });
    res.json({ data: page });
  },

  async departments(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { competitorId } = parseQuery(mixQuery, req);
    res.json({ data: await jobService.getDepartmentMix(organizationId, competitorId) });
  },
};
