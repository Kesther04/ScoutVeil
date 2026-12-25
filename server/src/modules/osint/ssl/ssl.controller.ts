import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { sslService } from "./ssl.service";

const listQuery = z.object({
  competitorId: z.string().optional(),
  includeExpired: z.stringbool().default(false),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

export const sslController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { limit, offset, ...filter } = parseQuery(listQuery, req);
    const page = await sslService.listCertificates(
      { organizationId, ...filter },
      { limit, offset }
    );
    res.json({ data: page });
  },
};
