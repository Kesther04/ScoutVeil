import { SignalType } from "@prisma/client";
import type { Request, Response } from "express";
import { z } from "zod";
import { getTenant } from "../../../shared/utils/auth";
import { parseQuery } from "../../../shared/utils/query";
import { MAX_SEARCH_LENGTH } from "../../../shared/utils/textSearch";
import { changelogService } from "./changelog.service";

const dateTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

const historyQuery = z
  .object({
    competitorId: z.string().optional(),
    type: z
      .string()
      .transform((value) => value.toUpperCase())
      .pipe(z.enum(SignalType, "Unknown signal type."))
      .optional(),
    q: z.string().max(MAX_SEARCH_LENGTH, "That search is too long.").optional(),
    from: dateTime.optional(),
    to: dateTime.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .refine(({ from, to }) => !from || !to || from < to, {
    path: ["to"],
    message: "The end date must be after the start date.",
  });

export const changelogController = {
  async list(req: Request, res: Response) {
    const { organizationId } = getTenant(req);
    const { limit, offset, type, ...filter } = parseQuery(historyQuery, req);
    const page = await changelogService.getHistory(
      { organizationId, signalType: type, ...filter },
      { limit, offset }
    );
    res.json({ data: page });
  },
};
