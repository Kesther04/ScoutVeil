import type { Signal } from "@prisma/client";
import { MESSAGE_THEMES } from "../../../shared/constants/themes";
import { buildEvidence, importance, toCited } from "../evidence";
import { findStoriesWithAi } from "./narrative.ai";
import { narrativeRepository, type NarrativeWithCompetitor } from "./narrative.repository";
import type { NarrativeDTO, Story } from "./narrative.types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Moves such as a new product line take weeks to show. */
export const STORY_WINDOW_DAYS = 45;
const MIN_SIGNALS = 3;

type Owner = { competitorId: string; organizationId: string; name: string };

export const narrativeService = {
  /** Finds the stories in a competitor's recent signals and keeps them. One
   *  that goes on is updated, so it isn't told again as if it were new. */
  async refresh(owner: Owner, until: Date, { useAi = true } = {}): Promise<Story[]> {
    const signals = await narrativeRepository.listSignals(
      owner.competitorId,
      new Date(until.getTime() - STORY_WINDOW_DAYS * DAY_MS),
      until
    );
    const kinds = new Set(signals.map(({ signalType }) => signalType));
    if (signals.length < MIN_SIGNALS || kinds.size < 2) return [];

    const stories =
      (useAi ? await findStoriesWithAi(owner.name, buildEvidence(signals)) : null) ??
      findStoriesByTheme(owner.name, signals);

    const known = await narrativeRepository.listRecent(owner.competitorId, until);
    for (const story of stories) {
      const ids = story.signals.map(({ id }) => id);
      const same = known.find(({ linkedSignalIds }) => overlap(linkedSignalIds, ids) >= 0.5);
      if (same) await narrativeRepository.update(same.id, story, until);
      else await narrativeRepository.create(owner, story, until);
    }
    return stories;
  },

  async list(organizationId: string, competitorId?: string): Promise<NarrativeDTO[]> {
    const since = new Date(Date.now() - STORY_WINDOW_DAYS * DAY_MS);
    const narratives = await narrativeRepository.list(organizationId, since, competitorId);
    const signals = await narrativeRepository.findSignals(
      organizationId,
      narratives.flatMap(({ linkedSignalIds }) => linkedSignalIds)
    );
    return narratives.map((narrative) => toDTO(narrative, signals));
  },
};

/** Share of the smaller set that's in both. */
function overlap(a: string[], b: string[]): number {
  const smaller = Math.min(a.length, b.length);
  return smaller === 0 ? 0 : a.filter((id) => b.includes(id)).length / smaller;
}

/** Words that point to a theme in places where nobody writes sentences:
 *  subdomains, job titles, DNS records. */
const THEME_HINTS: Record<string, RegExp> = {
  enterprise: /\b(?:sso|okta|saml|scim|trust|strategic account|key account|audit)\b/i,
};

/** Without a language model: a theme that at least three signals of two kinds
 *  share. Says no more than that. */
export function findStoriesByTheme(company: string, signals: Signal[]): Story[] {
  const stories = MESSAGE_THEMES.flatMap(([theme, pattern]) => {
    const matching = signals
      .filter(({ summary }) => pattern.test(summary) || THEME_HINTS[theme]?.test(summary))
      .sort((a, b) => importance(b) - importance(a))
      .slice(0, 8);
    const kinds = new Set(matching.map(({ signalType }) => signalType));
    if (matching.length < MIN_SIGNALS || kinds.size < 2) return [];
    return [
      {
        title: `Several signs of a move towards ${theme}`,
        description: `${matching.length} signals from ${kinds.size} different sources have to do with ${theme}. Together they suggest it's becoming more important to ${company}.`,
        signals: matching.map(toCited),
      },
    ];
  });
  return stories.sort((a, b) => b.signals.length - a.signals.length).slice(0, 1);
}

function toDTO(narrative: NarrativeWithCompetitor, signals: Signal[]): NarrativeDTO {
  return {
    id: narrative.id,
    competitorId: narrative.competitorId,
    competitorName: narrative.competitor.name,
    title: narrative.title,
    description: narrative.description,
    signals: signals.filter(({ id }) => narrative.linkedSignalIds.includes(id)).map(toCited),
    createdAt: narrative.createdAt.toISOString(),
    updatedAt: narrative.updatedAt.toISOString(),
  };
}
