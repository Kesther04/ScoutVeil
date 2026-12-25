import type { Prisma } from "@prisma/client";
import { prisma } from "../../shared/database";
import { searchWords } from "../../shared/utils/textSearch";
import type { CompetitorMatchDTO } from "./search.types";

export const searchRepository = {
  async findCompetitors(
    organizationId: string,
    q: string,
    limit: number
  ): Promise<{ items: CompetitorMatchDTO[]; total: number }> {
    const where: Prisma.CompetitorWhereInput = {
      organizationId,
      AND: searchWords(q).map((word) => {
        const contains = { contains: word, mode: "insensitive" } as const;
        return { OR: [{ name: contains }, { domain: contains }] };
      }),
    };
    const [items, total] = await Promise.all([
      prisma.competitor.findMany({
        where,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        take: limit,
        select: { id: true, name: true, domain: true },
      }),
      prisma.competitor.count({ where }),
    ]);
    return { items, total };
  },
};
