import { computeThreatScore, HISTORY_DAYS } from "./threatscore.calculator";
import { threatScoreRepository, type ScoreWithCompetitor } from "./threatscore.repository";
import type { ComputedScore, Contributions, ThreatScoreDTO } from "./threatscore.types";
import type { ThreatCategory } from "../../../shared/constants/signalTypes";
import type { ScoreLevel } from "../../../shared/constants/threatLevels";

const DAY_MS = 24 * 60 * 60 * 1000;
const TREND_DAYS = 60;

export const threatScoreService = {
  /** Scores a competitor again and stores the result with the signals behind
   *  it. Null when the competitor is gone. */
  async recalculate(competitorId: string, now = new Date()): Promise<ComputedScore | null> {
    const competitor = await threatScoreRepository.findCompetitor(competitorId);
    if (!competitor) return null;
    const signals = await threatScoreRepository.listSignals(
      competitorId,
      new Date(now.getTime() - HISTORY_DAYS * DAY_MS)
    );
    const result = computeThreatScore(signals, competitor.createdAt, now);
    const { organizationId } = competitor;
    await threatScoreRepository.save({ competitorId, organizationId }, result, now);
    return result;
  },

  async listScores(organizationId: string, competitorId?: string): Promise<ThreatScoreDTO[]> {
    const latest = await threatScoreRepository.listLatest(organizationId, competitorId);
    const history = await threatScoreRepository.listHistory(
      latest.map((score) => score.competitorId),
      new Date(Date.now() - TREND_DAYS * DAY_MS)
    );
    return latest.map((score) =>
      toDTO(
        score,
        history.filter((past) => past.competitorId === score.competitorId)
      )
    );
  },

  listActiveCompetitorIds: threatScoreRepository.listActiveCompetitorIds,
};

function toDTO(
  score: ScoreWithCompetitor,
  history: { score: number; computedAt: Date }[]
): ThreatScoreDTO {
  // The last score of each day
  const byDay = new Map(
    history.map((past) => [past.computedAt.toISOString().slice(0, 10), past.score])
  );
  return {
    competitorId: score.competitorId,
    competitorName: score.competitor.name,
    score: score.score,
    level: score.level.toLowerCase() as Lowercase<ScoreLevel>,
    velocity: score.velocity,
    category: score.category as ThreatCategory | null,
    reasoning: score.reasoning ?? "",
    computedAt: score.computedAt.toISOString(),
    contributions: score.contributions as Contributions,
    history: [...byDay].map(([date, value]) => ({ date, score: value })),
  };
}
