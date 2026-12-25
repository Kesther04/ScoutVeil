import { apiClient } from "../../services/client";
import { useAsyncData } from "./useAsyncData";

export type Organization = {
  id: string;
  name: string;
  plan: "FREE" | "PAID";
  role: "OWNER" | "ADMIN" | "MEMBER";
  competitorCount: number;
  competitorLimit: number;
  /** What each plan allows. */
  planLimits: Record<"FREE" | "PAID", number>;
  createdAt: string;
};

async function loadOrganization(): Promise<Organization> {
  const response = await apiClient.get("/organizations/current");
  return response.data.data;
}

/** The signed-in user's organization, with its plan limits. */
export function useOrganization() {
  const { data, ...rest } = useAsyncData(loadOrganization, "Couldn't load your organization.");
  return { organization: data, ...rest };
}
