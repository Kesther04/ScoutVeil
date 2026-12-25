import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { narrativeService } from "./narrative.service";

const listQuery = z.object({ competitorId: z.string().optional() });

export const narrativeController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { competitorId } = parseQuery(listQuery, req);
    res.json({ data: await narrativeService.list(organizationId, competitorId) });
  },
};
