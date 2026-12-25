import type { AlertPreference } from "@prisma/client";
import { THREAT_CATEGORIES, weighSignal } from "../../../shared/constants/signalTypes";
import { AppError } from "../../../shared/utils/appError";
import { toCited } from "../evidence";
import { recommendationService } from "../recommendations/recommendation.service";
import { sendAlertEmails } from "./alert.dispatcher";
import { alertRepository, type AlertWithDetails, type NewFinding } from "./alert.repository";
import type { AlertDTO, AlertPageDTO, AlertPreferences } from "./alert.types";

/** News that couldn't be told within a day isn't worth an interruption. */
const FRESH_MS = 24 * 60 * 60 * 1000;

export const alertService = {
  /** Works out what to do about a competitor's new important signals, then
   *  tells everyone who wants to know. Safe to run again after a failure. */
  async handleFindings(
    competitorId: string,
    { useAi = true, since = new Date(Date.now() - FRESH_MS) } = {}
  ): Promise<void> {
    const competitor = await alertRepository.findCompetitor(competitorId);
    if (!competitor) return;

    const signals = await alertRepository.listUnhandled(competitorId, since);
    if (signals.length > 0) {
      const [actions, people] = await Promise.all([
        recommendationService.suggest(competitor, signals, { useAi }),
        alertRepository.listPeople(competitor.organizationId),
      ]);
      const findings: NewFinding[] = signals.map((signal, index) => {
        const { category } = weighSignal(signal);
        return {
          signal,
          action: actions[index]!,
          recipients: people.flatMap(({ id: userId, alertPreference }) => {
            const wants = toPreferences(alertPreference);
            if (!wants.categories.includes(category)) return [];
            return [
              ...(wants.inApp ? [{ userId, channel: "IN_APP" as const }] : []),
              ...(wants.email ? [{ userId, channel: "EMAIL" as const }] : []),
            ];
          }),
        };
      });
      await alertRepository.saveFindings(findings);
    }
    await sendAlertEmails(await alertRepository.listUnsentEmails(competitorId, since));
  },

  async list(
    userId: string,
    options: { unreadOnly: boolean; limit: number; offset: number }
  ): Promise<AlertPageDTO> {
    const { items, ...counts } = await alertRepository.listInApp(userId, options);
    return { items: items.map(toDTO), ...counts };
  },

  async setRead(userId: string, id: string, read: boolean): Promise<void> {
    if (!(await alertRepository.setRead(userId, id, read))) {
      throw new AppError("Alert not found.", 404);
    }
  },

  markAllRead: alertRepository.markAllRead,

  async getPreferences(userId: string): Promise<AlertPreferences> {
    return toPreferences(await alertRepository.findPreference(userId));
  },

  async updatePreferences(
    userId: string,
    { categories, ...switches }: Partial<AlertPreferences>
  ): Promise<AlertPreferences> {
    const saved = await alertRepository.savePreference(userId, {
      ...switches,
      ...(categories
        ? { mutedCategories: THREAT_CATEGORIES.filter((item) => !categories.includes(item)) }
        : {}),
    });
    return toPreferences(saved);
  },
};

function toPreferences(row: AlertPreference | null): AlertPreferences {
  return {
    email: row?.email ?? true,
    inApp: row?.inApp ?? true,
    weeklyDigest: row?.weeklyDigest ?? true,
    categories: THREAT_CATEGORIES.filter((item) => !row?.mutedCategories.includes(item)),
  };
}

function toDTO({ competitor, signal, ...alert }: AlertWithDetails): AlertDTO {
  const { recommendation } = signal;
  return {
    id: alert.id,
    competitorId: alert.competitorId,
    competitorName: competitor.name,
    read: alert.read,
    createdAt: alert.createdAt.toISOString(),
    signal: toCited(signal),
    recommendation: recommendation && {
      id: recommendation.id,
      title: recommendation.title,
      detail: recommendation.detail,
      actioned: recommendation.actioned,
    },
  };
}
