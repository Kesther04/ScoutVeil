import { apiClient } from "../../services/client";
import type { SearchResults } from "./types";

export const searchApi = {
  search: async (q: string): Promise<SearchResults> => {
    const response = await apiClient.get("/search", { params: { q } });
    return response.data.data;
  },
};
