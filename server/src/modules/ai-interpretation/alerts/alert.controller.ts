import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { alertService } from "./alert.service";

const listQuery = z.object({
  unread: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

/** Alerts belong to a person, not to their organization. */
export const alertController = {
  async list(req: Request, res: Response) {
    const { userId } = getTenant(req);
    const { unread, ...page } = parseQuery(listQuery, req);
    res.json({ data: await alertService.list(userId, { unreadOnly: unread === "true", ...page }) });
  },

  async update(req: Request, res: Response) {
    const { userId } = getTenant(req);
    await alertService.setRead(userId, String(req.params.id), req.body.read);
    res.status(204).end();
  },

  async markAllRead(req: Request, res: Response) {
    await alertService.markAllRead(getTenant(req).userId);
    res.status(204).end();
  },

  async getPreferences(req: Request, res: Response) {
    res.json({ data: await alertService.getPreferences(getTenant(req).userId) });
  },

  async updatePreferences(req: Request, res: Response) {
    const { userId } = getTenant(req);
    res.json({ data: await alertService.updatePreferences(userId, req.body) });
  },
};
