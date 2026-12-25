import type { Prisma } from "@prisma/client";
import type { SignalTypeSlug } from "../signal-monitor/change-log/changelog.types";
import type { PageScanResult } from "../signal-monitor/website/website.types";
import type { ScoreLevel } from "../../shared/constants/threatLevels";
import type { Profiles } from "../../shared/utils/profiles";
import type { WebsitePageType } from "../../shared/utils/domainParser";

export interface CreateCompetitorInput {
  domain: string;
  name?: string;
}

export type CompetitorStatusDTO = "active" | "paused";

export interface UpdateCompetitorInput {
  name?: string;
  status?: CompetitorStatusDTO;
  /** Only the ones to change. Null means there isn't one. */
  profiles?: Profiles;
}

/** The most recent scan, so the UI can say "checking now" or explain why a
 *  site shows no changes. */
export interface LastScanDTO {
  status: "queued" | "running" | "success" | "failed";
  at: string;
  pages: PageScanResult[];
}

/** Exactly what the frontend's `Competitor` type expects. */
export interface CompetitorDTO {
  id: string;
  domain: string;
  name: string;
  status: CompetitorStatusDTO;
  addedAt: string;
  profiles: Profiles;
  lastChangeAt: string | null;
  lastChangeSummary: string | null;
  lastChangeType: SignalTypeSlug | null;
  /** Only when the last change was on the website. */
  lastChangePageType: WebsitePageType | null;
  lastScan: LastScanDTO | null;
  /** Null until it was scored for the first time. */
  threat: { score: number; level: Lowercase<ScoreLevel> } | null;
}

export interface DashboardSummaryDTO {
  totalCompetitors: number;
  changesThisWeek: number;
  competitors: CompetitorDTO[];
}

/** Eager-loads the latest signal of any kind and the latest score, so a CompetitorDTO never needs a
 *  second query per competitor. */
export const withLatestChange = {
  signals: {
    orderBy: { detectedAt: "desc" },
    take: 1,
  },
  threatScores: {
    orderBy: { computedAt: "desc" },
    take: 1,
    select: { score: true, level: true },
  },
} satisfies Prisma.CompetitorInclude;

export type CompetitorWithLatestChange = Prisma.CompetitorGetPayload<{
  include: typeof withLatestChange;
}>;
