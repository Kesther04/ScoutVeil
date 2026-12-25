import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { techStackService } from "./techstack.service";

const listQuery = z.object({
  competitorId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

export const techStackController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { limit, offset, competitorId } = parseQuery(listQuery, req);
    const page = await techStackService.list({ organizationId, competitorId }, { limit, offset });
    res.json({ data: page });
  },
};
