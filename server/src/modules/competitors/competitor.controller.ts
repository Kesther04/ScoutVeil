import type { Request, Response } from "express";
import { getTenant } from "../../shared/utils/auth";
import { competitorService } from "./competitor.service";

export const competitorController = {
  async create(req: Request, res: Response) {
    const competitor = await competitorService.createCompetitor(getTenant(req), req.body);
    res.status(201).json({ data: competitor });
  },

  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    res.json({ data: await competitorService.listCompetitors(organizationId) });
  },

  async getById(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const id = req.params.id as string;
    res.json({ data: await competitorService.getCompetitorById(id, organizationId) });
  },

  async update(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const id = req.params.id as string;
    res.json({ data: await competitorService.updateCompetitor(id, organizationId, req.body) });
  },

  async remove(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    await competitorService.removeCompetitor(req.params.id as string, organizationId);
    res.status(204).send();
  },

  async dashboardSummary(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    res.json({ data: await competitorService.getDashboardSummary(organizationId) });
  },
};
