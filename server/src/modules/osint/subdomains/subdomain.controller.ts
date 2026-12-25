import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { MAX_SEARCH_LENGTH } from "../../../shared/utils/textSearch";
import { subdomainService } from "./subdomain.service";

const listQuery = z.object({
  competitorId: z.string().optional(),
  q: z.string().max(MAX_SEARCH_LENGTH, "That search is too long.").optional(),
  onlyNew: z.stringbool().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const subdomainController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { limit, offset, ...filter } = parseQuery(listQuery, req);
    const page = await subdomainService.listSubdomains(
      { organizationId, ...filter },
      { limit, offset }
    );
    res.json({ data: page });
  },
};
