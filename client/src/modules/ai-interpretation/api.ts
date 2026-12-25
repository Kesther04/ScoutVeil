import { apiClient } from "../../services/client";
import type { DigestIssue, Narrative, ThreatScore } from "./types";

export const aiApi = {
  listThreatScores: async (params: { competitorId?: string }): Promise<ThreatScore[]> => {
    const response = await apiClient.get("/ai/threat-scores", { params });
    return response.data.data;
  },

  listNarratives: async (params: { competitorId?: string }): Promise<Narrative[]> => {
    const response = await apiClient.get("/ai/narratives", { params });
    return response.data.data;
  },

  /** The latest issue unless `periodEnd` names one. Null: none written yet. */
  getDigestIssue: async (periodEnd?: string): Promise<DigestIssue | null> => {
    const response = await apiClient.get("/ai/digests", { params: { periodEnd } });
    return response.data.data;
  },

  /** Starts a digest of the last seven days. `count` digests will follow. */
  createDigest: async (): Promise<{ periodEnd: string; count: number }> => {
    const response = await apiClient.post("/ai/digests");
    return response.data.data;
  },
};
