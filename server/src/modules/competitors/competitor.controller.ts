// import type { Request, Response } from "express";
// import { competitorService } from "./competitor.service";
// import { getUserId } from "../../shared/utils/auth";

// export const competitorController = {
//   async getAll(req: Request, res: Response) {
//     const userId = getUserId(req);
//     const competitors = await competitorService.getAllCompetitors(userId);
//     res.json({ status: "success", data: competitors });
//   },

//   async getById(req: Request, res: Response) {
//     const userId = getUserId(req);
//     const competitor = await competitorService.getCompetitorById(req.params.id as string, userId);
//     res.json({ status: "success", data: competitor });
//   },

//   async create(req: Request, res: Response) {
//     const userId = getUserId(req);
//     const competitor = await competitorService.createCompetitor(userId, req.body);
//     res.status(201).json({ status: "success", data: competitor });
//   },

//   async update(req: Request, res: Response) {
//     const userId = getUserId(req);
//     const competitor = await competitorService.updateCompetitor(req.params.id as string, userId, req.body);
//     res.json({ status: "success", data: competitor });
//   },

//   async delete(req: Request, res: Response) {
//     const userId = getUserId(req);
//     await competitorService.deleteCompetitor(req.params.id as string, userId);
//     res.status(204).send();
//   },
// };

// src/modules/competitors/competitor.controller.ts
import type { Request, Response } from "express";
import { competitorService } from "./competitor.service";
import { getUserId } from "../../shared/utils/auth";

export const competitorController = {
  async create(req: Request, res: Response) {
    const userId = getUserId(req);
    const competitor = await competitorService.createCompetitor(userId, req.body);
    res.status(201).json({ data: competitor });
  },

  async list(req: Request, res: Response) {
    const userId = getUserId(req);
    const competitors = await competitorService.listCompetitors(userId);
    res.json({ data: competitors });
  },

  async getById(req: Request, res: Response) {
    const userId = getUserId(req);
    const competitor = await competitorService.getCompetitorById(
      req.params.id as string,
      userId
    );
    res.json({ data: competitor });
  },

  async remove(req: Request, res: Response) {
    const userId = getUserId(req);
    await competitorService.removeCompetitor(req.params.id as string, userId);
    res.status(204).send();
  },

  async dashboardSummary(req: Request, res: Response) {
    const userId = getUserId(req);
    const summary = await competitorService.getDashboardSummary(userId);
    res.json({ data: summary });
  },
};
