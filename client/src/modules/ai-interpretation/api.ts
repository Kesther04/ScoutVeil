import { apiClient } from "../../services/client";
import type {
  AlertPage,
  AlertPreferences,
  DigestIssue,
  Narrative,
  RecommendationPage,
  ThreatScore,
} from "./types";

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

  listAlerts: async (params: {
    unread?: boolean;
    limit: number;
    offset?: number;
  }): Promise<AlertPage> => {
    const response = await apiClient.get("/ai/alerts", { params });
    return response.data.data;
  },
  setAlertRead: async (id: string, read: boolean): Promise<void> => {
    await apiClient.patch(`/ai/alerts/${id}`, { read });
  },
  markAllAlertsRead: async (): Promise<void> => {
    await apiClient.post("/ai/alerts/read-all");
  },
  getAlertPreferences: async (): Promise<AlertPreferences> => {
    const response = await apiClient.get("/ai/alerts/preferences");
    return response.data.data;
  },
  updateAlertPreferences: async (changes: Partial<AlertPreferences>): Promise<AlertPreferences> => {
    const response = await apiClient.patch("/ai/alerts/preferences", changes);
    return response.data.data;
  },

  listRecommendations: async (params: {
    competitorId?: string;
    status?: "open" | "done";
    limit: number;
    offset?: number;
  }): Promise<RecommendationPage> => {
    const response = await apiClient.get("/ai/recommendations", { params });
    return response.data.data;
  },
  setRecommendationDone: async (id: string, actioned: boolean): Promise<void> => {
    await apiClient.patch(`/ai/recommendations/${id}`, { actioned });
  },
};
