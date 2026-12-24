import type { Request, Response } from "express";
import { getTenant } from "../../shared/utils/auth";
import { orgService } from "./org.service";

export const orgController = {
  async getCurrent(req: Request, res: Response) {
    res.json({ data: await orgService.getCurrent(getTenant(req)) });
  },

  async update(req: Request, res: Response) {
    res.json({ data: await orgService.rename(getTenant(req), req.body.name) });
  },

  async listMembers(req: Request, res: Response) {
    res.json({ data: await orgService.listMembers(getTenant(req)) });
  },
};
