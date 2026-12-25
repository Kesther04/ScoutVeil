import type { Signal } from "@prisma/client";
import { AppError } from "../../../shared/utils/appError";
import { defaultActionFor, type SuggestedAction } from "../default-actions";
import { toCited } from "../evidence";
import { recommendWithAi } from "./recommendation.ai";
import { recommendationRepository } from "./recommendation.repository";
import type { RecommendationPageDTO } from "./recommendation.types";

const CONTEXT_MS = 30 * 24 * 60 * 60 * 1000;

export const recommendationService = {
  /** One action for each signal, in the same order. */
  async suggest(
    competitor: { id: string; name: string },
    signals: Signal[],
    { useAi = true } = {}
  ): Promise<SuggestedAction[]> {
    const written = useAi
      ? await recommendWithAi(
          competitor.name,
          signals,
          await recommendationRepository.listEarlier(
            competitor.id,
            new Date(Date.now() - CONTEXT_MS),
            signals.map(({ id }) => id)
          )
        )
      : new Map<string, SuggestedAction>();
    return signals.map((signal) => written.get(signal.id) ?? defaultActionFor(signal));
  },

  async list(
    filter: { organizationId: string; competitorId?: string; actioned?: boolean },
    page: { limit: number; offset: number }
  ): Promise<RecommendationPageDTO> {
    const { items, total } = await recommendationRepository.list(filter, page);
    return {
      items: items.map(({ competitor, signal, ...item }) => ({
        id: item.id,
        competitorId: item.competitorId,
        competitorName: competitor.name,
        title: item.title,
        detail: item.detail,
        actioned: item.actioned,
        createdAt: item.createdAt.toISOString(),
        signal: toCited(signal),
      })),
      total,
    };
  },

  async setActioned(organizationId: string, id: string, actioned: boolean): Promise<void> {
    if (!(await recommendationRepository.setActioned(organizationId, id, actioned))) {
      throw new AppError("Recommendation not found.", 404);
    }
  },
};
