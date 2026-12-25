import { apiClient } from "../../services/client";
import type { ThreatScore } from "./types";

export const aiApi = {
  listThreatScores: async (params: { competitorId?: string }): Promise<ThreatScore[]> => {
    const response = await apiClient.get("/ai/threat-scores", { params });
    return response.data.data;
  },
};
