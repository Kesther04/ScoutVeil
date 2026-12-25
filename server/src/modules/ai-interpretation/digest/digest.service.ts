import type { Digest, Prisma } from "@prisma/client";
import type { ScoreLevel } from "../../../shared/constants/threatLevels";
import { AppError } from "../../../shared/utils/appError";
import { buildEvidence } from "../evidence";
import { narrativeService } from "../narrative/narrative.service";
import { computeThreatScore, HISTORY_DAYS } from "../threat-score/threatscore.calculator";
import { writeDigestWithAi } from "./digest.ai";
import { sendDigestEmails } from "./digest.email";
import { digestRepository, type DigestWithCompetitor } from "./digest.repository";
import { writeDigestByRules } from "./digest.rules";
import type { DigestContent, DigestDTO, DigestIssueDTO, DigestPeriod } from "./digest.types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** An extra digest costs model requests, so not more often than this. */
const MIN_GAP_MS = 6 * 60 * 60 * 1000;

type Subject = { id: string; organizationId: string; name: string; createdAt: Date };

/** The seven days up to the last Monday, 00:00 UTC. */
export function lastWeek(now = new Date()): DigestPeriod {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const end = new Date(today - ((now.getUTCDay() + 6) % 7) * DAY_MS);
  return periodUntil(end);
}

export const periodUntil = (end: Date): DigestPeriod => ({
  start: new Date(end.getTime() - 7 * DAY_MS),
  end,
});

export const digestService = {
  /** Writes the digest of one competitor, unless this period has one. */
  async generate(
    competitor: Subject,
    { start, end }: DigestPeriod,
    { useAi = true } = {}
  ): Promise<Digest> {
    const existing = await digestRepository.find(competitor.id, end);
    if (existing) return existing;

    const { id: competitorId, organizationId, name, createdAt } = competitor;
    const history = await digestRepository.listSignals(
      competitorId,
      new Date(end.getTime() - HISTORY_DAYS * DAY_MS),
      end
    );
    const fresh = history.filter(({ detectedAt }) => detectedAt >= start);
    const score = computeThreatScore(history, createdAt, end);
    const stories =
      fresh.length > 0
        ? await narrativeService.refresh({ competitorId, organizationId, name }, end, { useAi })
        : [];

    // The signals that weigh most in the score may be older than this week
    const behindScore = new Set(score.contributions.signals.map(({ signalId }) => signalId));
    const earlier = history.filter(
      ({ id, detectedAt }) => detectedAt < start && behindScore.has(id)
    );
    // With nothing to report there's nothing to write, only to invent
    const answer =
      useAi && fresh.length > 0
        ? await writeDigestWithAi(name, { start, end }, score, buildEvidence(fresh, earlier))
        : null;
    const written = answer
      ? { ...answer.parsed, writtenBy: "model" as const }
      : writeDigestByRules(name, fresh, score);
    const content: DigestContent = {
      ...written,
      // Only the ones that went on this week
      stories: stories.filter(({ signals }) =>
        signals.some(({ id }) => fresh.some((signal) => signal.id === id))
      ),
    };

    const previous = await digestRepository.findPrevious(competitorId, end);
    return digestRepository.save({
      competitorId,
      organizationId,
      summary: content.summary.map(({ text }) => text).join(" "),
      content: content as unknown as Prisma.InputJsonObject,
      ...(answer ? { rawAiOutput: answer.raw } : {}),
      score: score.score,
      level: score.level,
      scoreChange: previous ? score.score - previous.score : null,
      signalCount: fresh.length,
      periodStart: start,
      periodEnd: end,
    });
  },

  /** Digests for everything an organization follows, one after another: they
   *  share the model's limits. */
  async generateForOrganization(
    organizationId: string,
    period: DigestPeriod,
    { sendEmail }: { sendEmail: boolean }
  ): Promise<number> {
    const competitors = await digestRepository.listActiveCompetitors(organizationId);
    for (const competitor of competitors) await this.generate(competitor, period);
    if (sendEmail) await this.email(organizationId, period.end);
    return competitors.length;
  },

  async email(organizationId: string, periodEnd: Date): Promise<void> {
    const digests = await digestRepository.listIssue(organizationId, periodEnd);
    if (digests.length === 0 || digests.every(({ emailedAt }) => emailedAt)) return;
    await sendDigestEmails(await digestRepository.listReaders(organizationId), digests.map(toDTO), {
      start: digests[0]!.periodStart,
      end: periodEnd,
    });
    await digestRepository.markEmailed(digests.map(({ id }) => id));
  },

  /** Checks whether an extra digest may be written now, up to this moment. */
  async planExtra(organizationId: string): Promise<{ period: DigestPeriod; count: number }> {
    const competitors = await digestRepository.listActiveCompetitors(organizationId);
    if (competitors.length === 0) {
      throw new AppError("You aren't tracking any active competitors.", 409);
    }
    const latest = await digestRepository.findIssueEnd(organizationId, undefined, "desc");
    if (latest && Date.now() - latest.getTime() < MIN_GAP_MS) {
      throw new AppError("The latest digest is only a few hours old. Try again later.", 409);
    }
    return { period: periodUntil(new Date()), count: competitors.length };
  },

  /** The issue that ended at `periodEnd`, or the latest. Null without any. */
  async getIssue(organizationId: string, periodEnd?: Date): Promise<DigestIssueDTO | null> {
    const end = await digestRepository.findIssueEnd(
      organizationId,
      periodEnd && { equals: periodEnd },
      "desc"
    );
    if (!end) {
      if (periodEnd) throw new AppError("Digest not found.", 404);
      return null;
    }
    const [digests, previous, next] = await Promise.all([
      digestRepository.listIssue(organizationId, end),
      digestRepository.findIssueEnd(organizationId, { lt: end }, "desc"),
      digestRepository.findIssueEnd(organizationId, { gt: end }, "asc"),
    ]);
    return {
      periodStart: digests[0]!.periodStart.toISOString(),
      periodEnd: end.toISOString(),
      previous: previous?.toISOString() ?? null,
      next: next?.toISOString() ?? null,
      digests: digests.map(toDTO),
    };
  },

  listOrganizationsToBrief: digestRepository.listOrganizationsToBrief,
};

function toDTO(digest: DigestWithCompetitor): DigestDTO {
  return {
    id: digest.id,
    competitorId: digest.competitorId,
    competitorName: digest.competitor.name,
    score: digest.score,
    level: digest.level.toLowerCase() as Lowercase<ScoreLevel>,
    scoreChange: digest.scoreChange,
    signalCount: digest.signalCount,
    content: digest.content as unknown as DigestContent,
  };
}
