import { COMPETITOR_LIMITS } from "../../shared/constants/planLimits";
import { AppError } from "../../shared/utils/appError";
import type { TenantContext } from "../../shared/utils/auth";
import type { WebsitePageType } from "../../shared/utils/domainParser";
import { logger } from "../../shared/utils/logger";
import { websiteRepository } from "../signal-monitor/website/website.repository";
import { websiteService } from "../signal-monitor/website/website.service";
import { competitorRepository } from "./competitor.repository";
import type {
  CompetitorDTO,
  CompetitorWithLatestChange,
  CreateCompetitorInput,
  DashboardSummaryDTO,
  UpdateCompetitorInput,
} from "./competitor.types";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const competitorService = {
  async createCompetitor(
    tenant: TenantContext,
    input: CreateCompetitorInput
  ): Promise<CompetitorDTO> {
    const { organizationId, userId, plan } = tenant;
    const limit = COMPETITOR_LIMITS[plan];
    const result = await competitorRepository.createWithinLimit(
      { organizationId, userId, domain: input.domain, name: input.name ?? input.domain },
      limit
    );

    if (result.outcome === "duplicate") {
      throw new AppError("You're already tracking this domain.", 409, {
        domain: "You're already tracking this domain.",
      });
    }
    if (result.outcome === "limit_reached") {
      const upgrade = plan === "FREE" ? ` Upgrade to track up to ${COMPETITOR_LIMITS.PAID}.` : "";
      throw new AppError(
        `Your plan tracks up to ${limit} competitors.${upgrade}`,
        403,
        {},
        "PLAN_LIMIT_REACHED"
      );
    }

    // Not awaited: the first scan takes a while and the competitor exists
    // whether or not it succeeds.
    websiteService.scanCompetitor(result.competitor).catch((error) => {
      logger.error("First scan failed", { competitorId: result.competitor.id, error });
    });
    return this.getCompetitorById(result.competitor.id, organizationId);
  },

  async listCompetitors(organizationId: string): Promise<CompetitorDTO[]> {
    return (await competitorRepository.list(organizationId)).map(toCompetitorDTO);
  },

  async getCompetitorById(id: string, organizationId: string): Promise<CompetitorDTO> {
    const competitor = await competitorRepository.findById(id, organizationId);
    if (!competitor) throw new AppError("Competitor not found.", 404);
    return toCompetitorDTO(competitor);
  },

  async updateCompetitor(
    id: string,
    organizationId: string,
    input: UpdateCompetitorInput
  ): Promise<CompetitorDTO> {
    await competitorRepository.update(id, organizationId, {
      ...(input.name ? { name: input.name } : {}),
      ...(input.status ? { status: input.status === "paused" ? "PAUSED" : "ACTIVE" } : {}),
    });
    return this.getCompetitorById(id, organizationId);
  },

  async removeCompetitor(id: string, organizationId: string): Promise<void> {
    const result = await competitorRepository.remove(id, organizationId);
    if (result.count === 0) throw new AppError("Competitor not found.", 404);
  },

  async getDashboardSummary(organizationId: string): Promise<DashboardSummaryDTO> {
    const [competitors, changesThisWeek] = await Promise.all([
      this.listCompetitors(organizationId),
      websiteRepository.countChangesSince(organizationId, new Date(Date.now() - WEEK_MS)),
    ]);
    return { totalCompetitors: competitors.length, changesThisWeek, competitors };
  },
};

function toCompetitorDTO(competitor: CompetitorWithLatestChange): CompetitorDTO {
  const latest = competitor.signals[0];
  const evidence = latest?.evidence as { pageType?: WebsitePageType } | null | undefined;

  return {
    id: competitor.id,
    domain: competitor.domain,
    name: competitor.name,
    status: competitor.status === "PAUSED" ? "paused" : "active",
    addedAt: competitor.createdAt.toISOString(),
    lastChangeAt: latest?.detectedAt.toISOString() ?? null,
    lastChangeSummary: latest?.summary ?? null,
    lastChangePageType: evidence?.pageType ?? null,
  };
}
