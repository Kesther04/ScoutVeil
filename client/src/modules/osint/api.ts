import { apiClient } from "../../services/client";
import type {
  ArchiveComparison,
  ArchivedVersion,
  Certificate,
  DnsRecord,
  OsintListParams,
  OsintPageOf,
  Subdomain,
  TechStackEntry,
  WhoisRecord,
} from "./types";

async function get<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const response = await apiClient.get(`/osint/${path}`, { params });
  return response.data.data;
}

export const osintApi = {
  listSubdomains: (params: OsintListParams & { onlyNew: boolean; q: string }) =>
    get<OsintPageOf<Subdomain> & { newCount: number }>("subdomains", params),
  listDnsRecords: (params: OsintListParams) => get<OsintPageOf<DnsRecord>>("dns", params),
  listCertificates: (params: OsintListParams & { includeExpired: boolean }) =>
    get<OsintPageOf<Certificate>>("ssl", params),
  listRegistrations: (params: OsintListParams) => get<OsintPageOf<WhoisRecord>>("whois", params),
  listTechStack: (params: OsintListParams) => get<OsintPageOf<TechStackEntry>>("techstack", params),
  listArchivedVersions: (params: OsintListParams) =>
    get<OsintPageOf<ArchivedVersion>>("wayback", params),
  compareVersions: (id: string) => get<ArchiveComparison>(`wayback/${id}/comparison`),
};
