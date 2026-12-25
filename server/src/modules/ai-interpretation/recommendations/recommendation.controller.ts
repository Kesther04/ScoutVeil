import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { recommendationService } from "./recommendation.service";

const listQuery = z.object({
  competitorId: z.string().optional(),
  status: z.enum(["open", "done"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const recommendationController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { limit, offset, status, competitorId } = parseQuery(listQuery, req);
    const page = await recommendationService.list(
      {
        organizationId,
        ...(competitorId ? { competitorId } : {}),
        ...(status ? { actioned: status === "done" } : {}),
      },
      { limit, offset }
    );
    res.json({ data: page });
  },

  async update(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    await recommendationService.setActioned(
      organizationId,
      String(req.params.id),
      req.body.actioned
    );
    res.status(204).end();
  },
};
