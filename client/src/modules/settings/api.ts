import { apiClient } from "../../services/client";
import type { Member } from "./types";

export const settingsApi = {
  listMembers: async (): Promise<Member[]> => {
    const response = await apiClient.get("/organizations/current/members");
    return response.data.data;
  },

  renameOrganization: async (name: string): Promise<void> => {
    await apiClient.patch("/organizations/current", { name });
  },
};
