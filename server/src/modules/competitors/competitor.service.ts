// import { competitorRepository } from "./competitor.repository";
// import { AppError } from "../../shared/utils/appError";
// import type { CreateCompetitorInput, UpdateCompetitorInput } from "./competitor.types";

// export const competitorService = {
//   async getAllCompetitors(userId: string) {
//     return competitorRepository.findAll(userId);
//   },

//   async getCompetitorById(id: string, userId: string) {
//     const competitor = await competitorRepository.findById(id, userId);
//     if (!competitor) {
//       throw new AppError("Competitor not found", 404);
//     }
//     return competitor;
//   },

//   async createCompetitor(userId: string, input: CreateCompetitorInput) {
//     // Check if THIS specific user already added this domain
//     const existing = await competitorRepository.findByDomain(userId, input.domain);
//     if (existing) {
//       throw new AppError("You have already added a competitor with this domain", 400);
//     }
//     return competitorRepository.create(userId, input);
//   },

//   async updateCompetitor(id: string, userId: string, input: UpdateCompetitorInput) {
//     // Ensures competitor belongs to the user before attempting update
//     const competitor = await this.getCompetitorById(id, userId);

//     // If changing domain, verify the user doesn't already have another entry for that domain
//     if (input.domain && input.domain.toLowerCase() !== competitor.domain.toLowerCase()) {
//       const existing = await competitorRepository.findByDomain(userId, input.domain);
//       if (existing) {
//         throw new AppError("You have already added a competitor with this domain", 400);
//       }
//     }

//     return competitorRepository.update(id, input);
//   },

//   async deleteCompetitor(id: string, userId: string) {
//     // Ensures competitor belongs to the user before deleting
//     await this.getCompetitorById(id, userId);
//     return competitorRepository.delete(id);
//   },
// };


// src/modules/competitors/competitor.service.ts
import { competitorRepository } from "./competitor.repository";
import { websiteRepository } from "../signal-monitor/website/website.repository";
import { websiteService } from "../signal-monitor/website/website.service";
import { logger } from "../../shared/utils/logger";
import { AppError } from "../../shared/utils/appError";
import type {
  CompetitorDTO,
  CompetitorWithLatestChange,
  CreateCompetitorInput,
  DashboardSummaryDTO,
} from "./competitor.types";

export const competitorService = {
  async createCompetitor(
    userId: string,
    input: CreateCompetitorInput
  ): Promise<CompetitorDTO> {
    const existing = await competitorRepository.findByUserAndDomain(
      userId,
      input.domain
    );
    if (existing) {
      throw new AppError("You're already tracking this domain.", 409);
    }

    const competitor = await competitorRepository.create(
      userId,
      input.domain,
      input.name
    );

    // Fire-and-forget baseline scan — gives the user something to look at
    // immediately instead of waiting for tomorrow's 6am cron. Errors are
    // logged, not surfaced, since the competitor was created successfully
    // either way.
    websiteService.scanCompetitor(competitor).catch((error) => {
      logger.error("Baseline scan failed for new competitor", {
        competitorId: competitor.id,
        error,
      });
    });

    return toCompetitorDTO(competitor, null);
  },

  async listCompetitors(userId: string): Promise<CompetitorDTO[]> {
    const competitors = await competitorRepository.list(userId);
    return attachPageTypes(competitors);
  },

  async getCompetitorById(id: string, userId: string): Promise<CompetitorDTO> {
    const competitor = await competitorRepository.findById(id, userId);
    if (!competitor) {
      throw new AppError("Competitor not found.", 404);
    }
    const [dto] = await attachPageTypes([competitor]);
    return dto ?? undefined as never; // Should never happen, but TS needs assurance
  },

  async removeCompetitor(id: string, userId: string): Promise<void> {
    const result = await competitorRepository.remove(id, userId);
    if (result.count === 0) {
      throw new AppError("Competitor not found.", 404);
    }
  },

  async getDashboardSummary(userId: string): Promise<DashboardSummaryDTO> {
    const [competitors, totalCompetitors] = await Promise.all([
      competitorRepository.list(userId),
      competitorRepository.countByUser(userId),
    ]);

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const changesThisWeek = await websiteRepository.countChangesSince(
      userId,
      sevenDaysAgo
    );

    return {
      totalCompetitors,
      changesThisWeek,
      competitors: await attachPageTypes(competitors),
    };
  },
};

/** ChangeLog doesn't store pageType directly (that lives on the
 *  WebsiteSnapshot it points to via sourceRef), so this batch-fetches the
 *  referenced snapshots once and stitches pageType onto each DTO instead
 *  of doing it per-competitor. */
async function attachPageTypes(
  competitors: CompetitorWithLatestChange[]
): Promise<CompetitorDTO[]> {
  const sourceRefs = competitors
    .map((c) => c.changeLogs[0]?.sourceRef)
    .filter((ref): ref is string => Boolean(ref));

  const snapshots = await websiteRepository.getSnapshotsByIds(sourceRefs);
  const pageTypeBySnapshotId = new Map(
    snapshots.map((s) => [s.id, s.pageType as "homepage" | "pricing"])
  );

  return competitors.map((competitor) => {
    const latestChange = competitor.changeLogs[0] ?? null;
    const pageType = latestChange?.sourceRef
      ? pageTypeBySnapshotId.get(latestChange.sourceRef) ?? null
      : null;
    return toCompetitorDTO(competitor, latestChange, pageType);
  });
}

function toCompetitorDTO(
  competitor: { id: string; domain: string; name: string | null; createdAt: Date },
  latestChange: { summary: string; createdAt: Date } | null,
  pageType: "homepage" | "pricing" | null = null
): CompetitorDTO {
  return {
    id: competitor.id,
    domain: competitor.domain,
    name: competitor.name,
    status: "active",
    addedAt: competitor.createdAt.toISOString(),
    lastChangeAt: latestChange?.createdAt.toISOString() ?? null,
    lastChangeSummary: latestChange?.summary ?? null,
    lastChangePageType: pageType,
  };
}
