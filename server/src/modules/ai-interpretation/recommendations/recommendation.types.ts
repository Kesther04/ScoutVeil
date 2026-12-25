import type { CitedSignal } from "../evidence";

export interface RecommendationDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  title: string;
  detail: string;
  actioned: boolean;
  createdAt: string;
  /** What it's about. */
  signal: CitedSignal;
}

export interface RecommendationPageDTO {
  items: RecommendationDTO[];
  total: number;
}
