// import type { Competitor as PrismaCompetitor } from "@prisma/client";

// export interface CreateCompetitorInput {
//   name: string;
//   domain: string;
// }

// export interface UpdateCompetitorInput {
//   name?: string;
//   domain?: string;
// }

// export type CompetitorResponse = PrismaCompetitor;

// src/modules/competitors/competitor.types.ts
import type { Competitor as PrismaCompetitor } from "@prisma/client";

export interface CreateCompetitorInput {
  domain: string;
  name?: string;
}

export type CompetitorStatusDTO = "active" | "paused";

/** Exactly what the frontend's `Competitor` type expects. */
export interface CompetitorDTO {
  id: string;
  domain: string;
  name: string | null;
  status: CompetitorStatusDTO;
  addedAt: string;
  lastChangeAt: string | null;
  lastChangeSummary: string | null;
  lastChangePageType: "homepage" | "pricing" | null;
}

export interface DashboardSummaryDTO {
  totalCompetitors: number;
  changesThisWeek: number;
  competitors: CompetitorDTO[];
}

/** The shape competitor.repository.list() returns — a competitor with its
 *  single most recent website ChangeLog entry (if any) eager-loaded, so
 *  the service layer can build a CompetitorDTO without a second query. */
export type CompetitorWithLatestChange = PrismaCompetitor & {
  changeLogs: {
    id: string;
    summary: string;
    createdAt: Date;
    sourceRef: string | null;
  }[];
};
