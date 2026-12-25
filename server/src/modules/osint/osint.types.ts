export type OsintFilter = { organizationId: string; competitorId?: string | undefined };
export type PageRequest = { limit: number; offset: number };

export const toWhere = ({ organizationId, competitorId }: OsintFilter) => ({
  organizationId,
  ...(competitorId ? { competitorId } : {}),
});
