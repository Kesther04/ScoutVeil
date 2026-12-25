import type { ScanRun } from "@prisma/client";
import { competitorCreated, profilesChanged } from "../../infrastructure/events/competitor.events";
import { COMPETITOR_LIMITS } from "../../shared/constants/planLimits";
import { AppError } from "../../shared/utils/appError";
import type { TenantContext } from "../../shared/utils/auth";
import type { ScoreLevel } from "../../shared/constants/threatLevels";
import type { Profiles } from "../../shared/utils/profiles";
import type { WebsitePageType } from "../../shared/utils/domainParser";
import { changelogService } from "../signal-monitor/change-log/changelog.service";
import type { SignalTypeSlug } from "../signal-monitor/change-log/changelog.types";
import type { PageScanResult } from "../signal-monitor/website/website.types";
import { competitorRepository } from "./competitor.repository";
import type {
  CompetitorDTO,
  CompetitorWithLatestChange,
  CreateCompetitorInput,
  DashboardSummaryDTO,
  LastScanDTO,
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

    competitorCreated.emit({ competitorId: result.competitor.id, organizationId });
    return this.getCompetitorById(result.competitor.id, organizationId);
  },

  async listCompetitors(organizationId: string): Promise<CompetitorDTO[]> {
    return attachLastScans(await competitorRepository.list(organizationId));
  },

  async getCompetitorById(id: string, organizationId: string): Promise<CompetitorDTO> {
    const competitor = await competitorRepository.findById(id, organizationId);
    const [dto] = competitor ? await attachLastScans([competitor]) : [];
    if (!dto) throw new AppError("Competitor not found.", 404);
    return dto;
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
    if (input.profiles) {
      await competitorRepository.setProfiles(id, organizationId, input.profiles);
    }
    const competitor = await this.getCompetitorById(id, organizationId);
    if (input.profiles && competitor.status === "active") {
      profilesChanged.emit({ competitorId: id, organizationId });
    }
    return competitor;
  },

  async removeCompetitor(id: string, organizationId: string): Promise<void> {
    const result = await competitorRepository.remove(id, organizationId);
    if (result.count === 0) throw new AppError("Competitor not found.", 404);
  },

  async getDashboardSummary(organizationId: string): Promise<DashboardSummaryDTO> {
    const [competitors, changesThisWeek] = await Promise.all([
      this.listCompetitors(organizationId),
      changelogService.countSince(organizationId, new Date(Date.now() - WEEK_MS)),
    ]);
    return { totalCompetitors: competitors.length, changesThisWeek, competitors };
  },
};

async function attachLastScans(
  competitors: CompetitorWithLatestChange[]
): Promise<CompetitorDTO[]> {
  const runs = await competitorRepository.latestWebsiteScans(competitors.map(({ id }) => id));
  const runByCompetitor = new Map(runs.map((run) => [run.competitorId, run]));
  return competitors.map((competitor) =>
    toCompetitorDTO(competitor, runByCompetitor.get(competitor.id))
  );
}

const SCAN_STATUS = {
  PENDING: "queued",
  RUNNING: "running",
  SUCCESS: "success",
  FAILED: "failed",
} as const;

function toLastScan(run: ScanRun): LastScanDTO {
  return {
    status: SCAN_STATUS[run.status],
    at: (run.finishedAt ?? run.startedAt).toISOString(),
    // Only per-page outcomes. errorMessage can hold internal details.
    pages: (run.details as PageScanResult[] | null) ?? [],
  };
}

function toCompetitorDTO(
  competitor: CompetitorWithLatestChange,
  lastScan: ScanRun | undefined
): CompetitorDTO {
  const latest = competitor.signals[0];
  const threat = competitor.threatScores[0];
  const evidence = latest?.evidence as { pageType?: WebsitePageType } | null | undefined;

  return {
    id: competitor.id,
    domain: competitor.domain,
    name: competitor.name,
    status: competitor.status === "PAUSED" ? "paused" : "active",
    addedAt: competitor.createdAt.toISOString(),
    profiles: competitor.profiles as Profiles,
    lastChangeAt: latest?.detectedAt.toISOString() ?? null,
    lastChangeSummary: latest?.summary ?? null,
    lastChangeType: (latest?.signalType.toLowerCase() as SignalTypeSlug | undefined) ?? null,
    lastChangePageType: latest?.signalType === "WEBSITE" ? (evidence?.pageType ?? null) : null,
    lastScan: lastScan ? toLastScan(lastScan) : null,
    threat: threat
      ? { score: threat.score, level: threat.level.toLowerCase() as Lowercase<ScoreLevel> }
      : null,
  };
}
