import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../shared/utils/auth";
import { parseQuery } from "../../shared/utils/query";
import { MAX_SEARCH_LENGTH } from "../../shared/utils/textSearch";
import { searchService } from "./search.service";

const searchQuery = z.object({
  q: z
    .string("Type something to search for.")
    .trim()
    .min(2, "Type at least 2 characters.")
    .max(MAX_SEARCH_LENGTH, "That search is too long."),
});

export const searchController = {
  async search(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { q } = parseQuery(searchQuery, req);
    res.json({ data: await searchService.search(organizationId, q) });
  },
};
