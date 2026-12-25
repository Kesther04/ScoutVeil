import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { threatScoreService } from "./threatscore.service";

const listQuery = z.object({ competitorId: z.string().optional() });

export const threatScoreController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { competitorId } = parseQuery(listQuery, req);
    res.json({ data: await threatScoreService.listScores(organizationId, competitorId) });
  },
};
