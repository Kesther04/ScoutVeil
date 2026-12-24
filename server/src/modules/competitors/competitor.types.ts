import type { Prisma } from "@prisma/client";
import type { PageScanResult } from "../signal-monitor/website/website.types";
import type { WebsitePageType } from "../../shared/utils/domainParser";

export interface CreateCompetitorInput {
  domain: string;
  name?: string;
}

export type CompetitorStatusDTO = "active" | "paused";

export interface UpdateCompetitorInput {
  name?: string;
  status?: CompetitorStatusDTO;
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
  lastChangeAt: string | null;
  lastChangeSummary: string | null;
  lastChangePageType: WebsitePageType | null;
  lastScan: LastScanDTO | null;
}

export interface DashboardSummaryDTO {
  totalCompetitors: number;
  changesThisWeek: number;
  competitors: CompetitorDTO[];
}

/** Eager-loads the latest website signal, so a CompetitorDTO never needs a
 *  second query per competitor. */
export const withLatestChange = {
  signals: {
    where: { signalType: "WEBSITE" },
    orderBy: { detectedAt: "desc" },
    take: 1,
  },
} satisfies Prisma.CompetitorInclude;

export type CompetitorWithLatestChange = Prisma.CompetitorGetPayload<{
  include: typeof withLatestChange;
}>;
