import { apiClient } from "../../services/client";
import type {
  CompanyNewsPage,
  CompanySummary,
  DepartmentMix,
  HistoryPage,
  JobFilters,
  JobPostingPage,
  ListWebsiteChangesParams,
  ReviewPage,
  ReviewSummary,
  SocialPostPage,
  SocialSummary,
  WebsiteChange,
} from "./types";

export const signalMonitorApi = {
  listWebsiteChanges: async (params?: ListWebsiteChangesParams): Promise<WebsiteChange[]> => {
    const response = await apiClient.get("/signals/website", { params });
    return response.data.data;
  },

  getWebsiteChangeById: async (id: string): Promise<WebsiteChange> => {
    const response = await apiClient.get(`/signals/website/${id}`);
    return response.data.data;
  },

  listJobPostings: async (
    params: JobFilters & { limit: number; offset: number }
  ): Promise<JobPostingPage> => {
    const response = await apiClient.get("/signals/jobs", { params });
    return response.data.data;
  },

  getDepartmentMix: async (params: { competitorId?: string }): Promise<DepartmentMix> => {
    const response = await apiClient.get("/signals/jobs/departments", { params });
    return response.data.data;
  },

  listReviewSummaries: async (params: { competitorId?: string }): Promise<ReviewSummary[]> => {
    const response = await apiClient.get("/signals/reviews/summary", { params });
    return response.data.data;
  },

  listReviews: async (params: {
    competitorId?: string;
    tone?: string;
    limit: number;
    offset: number;
  }): Promise<ReviewPage> => {
    const response = await apiClient.get("/signals/reviews", { params });
    return response.data.data;
  },

  getSocialSummary: async (params: { competitorId?: string }): Promise<SocialSummary> => {
    const response = await apiClient.get("/signals/social/summary", { params });
    return response.data.data;
  },

  listSocialPosts: async (params: {
    competitorId?: string;
    limit: number;
    offset: number;
  }): Promise<SocialPostPage> => {
    const response = await apiClient.get("/signals/social", { params });
    return response.data.data;
  },

  getCompanySummary: async (params: { competitorId?: string }): Promise<CompanySummary> => {
    const response = await apiClient.get("/signals/company/summary", { params });
    return response.data.data;
  },

  listCompanyNews: async (params: {
    competitorId?: string;
    type?: string;
    limit: number;
    offset: number;
  }): Promise<CompanyNewsPage> => {
    const response = await apiClient.get("/signals/company", { params });
    return response.data.data;
  },

  listHistory: async (params: {
    competitorId?: string;
    type?: string;
    q?: string;
    /** ISO times. `from` is included, `to` isn't. */
    from?: string;
    to?: string;
    limit: number;
    offset: number;
  }): Promise<HistoryPage> => {
    const response = await apiClient.get("/signals/history", { params });
    return response.data.data;
  },
};
