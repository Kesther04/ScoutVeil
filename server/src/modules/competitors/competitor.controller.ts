import type { Request, Response } from "express";
import { competitorService } from "./competitor.service";
import { AppError } from "../../shared/utils/appError";

/** Helper to extract and enforce authenticated user ID */
function getUserId(req: Request): string {
  if (!req.user?.sub) {
    throw new AppError("You need to be signed in to do that.", 401);
  }
  return req.user.sub;
}

export const competitorController = {
  async getAll(req: Request, res: Response) {
    const userId = getUserId(req);
    const competitors = await competitorService.getAllCompetitors(userId);
    res.json({ status: "success", data: competitors });
  },

  async getById(req: Request, res: Response) {
    const userId = getUserId(req);
    const competitor = await competitorService.getCompetitorById(req.params.id as string, userId);
    res.json({ status: "success", data: competitor });
  },

  async create(req: Request, res: Response) {
    const userId = getUserId(req);
    const competitor = await competitorService.createCompetitor(userId, req.body);
    res.status(201).json({ status: "success", data: competitor });
  },

  async update(req: Request, res: Response) {
    const userId = getUserId(req);
    const competitor = await competitorService.updateCompetitor(req.params.id as string, userId, req.body);
    res.json({ status: "success", data: competitor });
  },

  async delete(req: Request, res: Response) {
    const userId = getUserId(req);
    await competitorService.deleteCompetitor(req.params.id as string, userId);
    res.status(204).send();
  },
};