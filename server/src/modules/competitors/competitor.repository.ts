// import { prisma } from "../../shared/database";
// import type { CreateCompetitorInput, UpdateCompetitorInput } from "./competitor.types";

// export const competitorRepository = {
//   findAll(userId: string) {
//     return prisma.competitor.findMany({
//       where: { userId },
//       orderBy: { createdAt: "desc" },
//     });
//   },

//   findById(id: string, userId: string) {
//     // Uses findFirst to strictly validate both id AND userId ownership
//     return prisma.competitor.findFirst({
//       where: { id, userId },
//       include: {
//         websiteSnapshots: { orderBy: { scannedAt: "desc" }, take: 5 },
//         changeLogs: { orderBy: { createdAt: "desc" }, take: 10 },
//         threatScores: { orderBy: { computedAt: "desc" }, take: 1 },
//       },
//     });
//   },

//   findByDomain(userId: string, domain: string) {
//     return prisma.competitor.findFirst({
//       where: {
//         userId,
//         domain: domain.toLowerCase(),
//       },
//     });
//   },

//   create(userId: string, data: CreateCompetitorInput) {
//     return prisma.competitor.create({
//       data: {
//         userId,
//         name: data.name,
//         domain: data.domain.toLowerCase(),
//       },
//     });
//   },

//   update(id: string, data: UpdateCompetitorInput) {
//     return prisma.competitor.update({
//       where: { id },
//       data: {
//         ...(data.name && { name: data.name }),
//         ...(data.domain && { domain: data.domain.toLowerCase() }),
//       },
//     });
//   },

//   delete(id: string) {
//     return prisma.competitor.delete({
//       where: { id },
//     });
//   },
// };

// src/modules/competitors/competitor.repository.ts
import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/database";
import type { CompetitorWithLatestChange } from "./competitor.types";

type Competitor = Prisma.CompetitorGetPayload<{}>;

const withLatestChangeLog = {
  changeLogs: {
    where: { signalType: "WEBSITE" as const },
    orderBy: { createdAt: "desc" as const },
    take: 1,
  },
};

export const competitorRepository = {
  create(userId: string, domain: string, name?: string): Promise<Competitor> {
    return prisma.competitor.create({
      data: { userId, domain, name: name ?? domain },
    });
  },

  findByUserAndDomain(userId: string, domain: string): Promise<Competitor | null> {
    return prisma.competitor.findFirst({ where: { userId, domain } });
  },

  list(userId: string): Promise<CompetitorWithLatestChange[]> {
    return prisma.competitor.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: withLatestChangeLog,
    }) as unknown as Promise<CompetitorWithLatestChange[]>;
  },

  findById(id: string, userId: string): Promise<CompetitorWithLatestChange | null> {
    return prisma.competitor.findFirst({
      where: { id, userId },
      include: withLatestChangeLog,
    }) as unknown as Promise<CompetitorWithLatestChange | null>;
  },

  remove(id: string, userId: string): Promise<Prisma.BatchPayload> {
    return prisma.competitor.deleteMany({ where: { id, userId } });
  },

  countByUser(userId: string): Promise<number> {
    return prisma.competitor.count({ where: { userId } });
  },
};
