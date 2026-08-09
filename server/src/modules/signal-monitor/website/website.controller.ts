import type { Request, Response } from "express";
import { websiteService } from "./website.service";
import { getUserId } from "../../../shared/utils/auth";

export const websiteController = {
  async triggerScan(req: Request, res: Response) {
    const { competitorId, url, pageType } = req.body;
    const snapshot = await websiteService.scanAndDiffPage({ competitorId, url, pageType });
    res.status(201).json({ status: "success", data: snapshot });
  },

  async getSnapshots(req: Request, res: Response) {
    const { competitorId } = req.params;
    const userId = getUserId(req);
    const snapshots = await websiteService.getCompetitorSnapshots(competitorId as string, userId);
    res.json({ status: "success", data: snapshots });
  },
};