import type { Request, Response } from "express";
import { getTenant } from "../../../shared/utils/auth";
import { websiteService } from "./website.service";

export const websiteController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const competitorId =
      typeof req.query.competitorId === "string" ? req.query.competitorId : undefined;
    res.json({ data: await websiteService.listWebsiteChanges(organizationId, competitorId) });
  },

  async getById(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const id = req.params.id as string;
    res.json({ data: await websiteService.getWebsiteChangeById(id, organizationId) });
  },
};
