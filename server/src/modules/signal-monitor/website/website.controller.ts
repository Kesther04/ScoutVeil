// import type { Request, Response } from "express";
// import { websiteService } from "./website.service";
// import { getUserId } from "../../../shared/utils/auth";

// export const websiteController = {
//   async triggerScan(req: Request, res: Response) {
//     const { competitorId, url, pageType } = req.body;
//     const snapshot = await websiteService.scanAndDiffPage({ competitorId, url, pageType });
//     res.status(201).json({ status: "success", data: snapshot });
//   },

//   async getSnapshots(req: Request, res: Response) {
//     const { competitorId } = req.params;
//     const userId = getUserId(req);
//     const snapshots = await websiteService.getCompetitorSnapshots(competitorId as string, userId);
//     res.json({ status: "success", data: snapshots });
//   },
// };

// src/modules/signal-monitor/website/website.controller.ts
import type { Request, Response } from "express";
import { websiteService } from "./website.service";
import { getUserId } from "../../../shared/utils/auth";

export const websiteController = {
  async list(req: Request, res: Response) {
    const userId = getUserId(req);
    const competitorId = typeof req.query.competitorId === "string" 
      ? req.query.competitorId 
      : undefined;
      
    const changes = await websiteService.listWebsiteChanges({ competitorId }, userId);
    res.json({ data: changes });
  },

  async getById(req: Request, res: Response) {
    const userId = getUserId(req);
    const change = await websiteService.getWebsiteChangeById(req.params.id as string, userId);
    res.json({ data: change });
  },
};
