import { createHash } from "crypto";
import type { CompanySignal } from "@prisma/client";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import { hasReadSource } from "../../../infrastructure/jobs/scan-history";
import type { RecordSignalInput } from "../change-log/changelog.types";
import type { ScanTarget } from "../website/website.types";
import { classifyNews, isSameStory } from "./company.classifier";
import { readNewsCoverage, readNewsroom } from "./company.press";
import {
  companyRepository,
  type CompanyFilter,
  type NewsWithCompetitor,
} from "./company.repository";
import type {
  CompanyNewsDTO,
  CompanyNewsType,
  CompanySource,
  CompanySourceStatus,
  CompanySummaryDTO,
  FoundNews,
} from "./company.types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** News sites keep writing about the same event for a while. */
const SAME_STORY_MS = 30 * DAY_MS;

/** Fewer articles than this a day is background noise. */
const MIN_COVERAGE = 3;

export type CompanyScanResult = {
  outcome: "read" | "failed";
  added: number;
  sources: Record<string, CompanySourceStatus>;
  retryable: boolean;
};

export const companyService = {
  async scanCompetitor(target: ScanTarget): Promise<CompanyScanResult> {
    const context = await companyRepository.getContext(target.id);
    const [newsroom, coverage] = await Promise.all([
      readNewsroom(target.domain),
      readNewsCoverage(context.name),
    ]);
    const sources: Record<CompanySource, CompanySourceStatus> = {
      newsroom: newsroom.status,
      gdelt: coverage.status,
      blog: context.hasBlog ? "read" : "no_page",
    };
    const blog: FoundNews[] = context.blogPosts.map(({ title, url }) => ({
      source: "blog",
      title,
      url,
      publisher: target.domain,
      publishedAt: null,
    }));

    const known = await companyRepository.listKnownIds(target.id);
    const fresh = new Map<string, FoundNews & { externalId: string }>();
    for (const item of [...newsroom.news, ...coverage.news, ...blog]) {
      const externalId = identify(item.url);
      if (!known.has(externalId) && !fresh.has(externalId)) {
        fresh.set(externalId, { ...item, externalId });
      }
    }
    const added = await saveNews(target, context, [...fresh.values()]);

    const wasRead = Object.values(sources).includes("read");
    return {
      outcome: wasRead || newsroom.status === "no_page" ? "read" : "failed",
      added,
      sources,
      retryable: Boolean(newsroom.retryable),
    };
  },

  async listNews(filter: CompanyFilter, page: { limit: number; offset: number }) {
    const { items, total } = await companyRepository.list(filter, page);
    return { items: items.map(toDTO), total };
  },

  async getSummary(organizationId: string, competitorId?: string): Promise<CompanySummaryDTO> {
    const [moves, coverage] = await Promise.all([
      companyRepository.listMoves(
        organizationId,
        new Date(Date.now() - 180 * DAY_MS),
        competitorId
      ),
      companyRepository.countCoverage(organizationId, new Date(Date.now() - 30 * DAY_MS)),
    ]);
    const stories = dropRepeats(moves);
    return {
      funding: stories.filter(({ type }) => type === "funding").map(toDTO),
      execChanges: stories.filter(({ type }) => type === "exec_change").map(toDTO),
      shareOfVoice: coverage
        .map(({ id, name, _count }) => ({
          competitorId: id,
          competitorName: name,
          mentions: _count.companySignals,
        }))
        .sort((a, b) => b.mentions - a.mentions),
    };
  },
};

function identify(url: string): string {
  const { hostname, pathname, searchParams } = new URL(url);
  // Some sites tell articles apart by "?id=" alone
  const query = [...searchParams].filter(([key]) => !key.startsWith("utm_")).join("&");
  const address = hostname.replace(/^www\./, "") + pathname.replace(/\/+$/, "") + query;
  return createHash("sha256").update(address.toLowerCase()).digest("hex").slice(0, 32);
}

async function saveNews(
  target: ScanTarget,
  context: { name: string; headline: string | null },
  fresh: (FoundNews & { externalId: string })[]
): Promise<number> {
  const classified = (await classifyNews({ ...context, domain: target.domain }, fresh))
    .map((item) => ({ ...item, externalId: identify(item.url) }))
    // The website scan already reports ordinary blog posts
    .filter(({ source, type }) => source !== "blog" || type !== "press");
  if (classified.length === 0) return 0;

  // What a source holds the first time it's read was there before tracking
  const followed = new Set<string>();
  for (const source of new Set(classified.map((item) => item.source))) {
    if (await hasReadSource(target.id, "company-scan", source)) followed.add(source);
  }
  const now = new Date();
  const dated = classified.map((item) => ({
    ...item,
    // It wasn't there yesterday
    publishedAt: item.publishedAt ?? (followed.has(item.source) ? now : null),
  }));
  const recent = await companyRepository.listRecent(
    target.id,
    new Date(Date.now() - SAME_STORY_MS)
  );
  const { added, signals } = await companyRepository.add(target, dated, (rows) =>
    describeNews(
      target,
      context.name,
      rows.filter(({ source }) => followed.has(source)),
      recent
    )
  );
  signals.forEach((signal) => signalDetected.emit(signal));
  return added;
}

const LABELS: Record<CompanyNewsType, string> = {
  funding: "Funding or deal",
  exec_change: "Leadership change",
  press: "Press release",
};

function describeNews(
  target: ScanTarget,
  name: string,
  added: CompanySignal[],
  recent: CompanySignal[]
): RecordSignalInput[] {
  const base = {
    competitorId: target.id,
    organizationId: target.organizationId,
    signalType: "COMPANY",
    sourceTable: "company_signals",
  } as const;
  const inputs: RecordSignalInput[] = [];
  const told = [...recent];

  // Their own announcement is a better source than an article about it
  const ownFirst = [...added].sort(
    (a, b) => Number(a.source === "gdelt") - Number(b.source === "gdelt")
  );
  for (const item of ownFirst) {
    const type = item.type as CompanyNewsType;
    if (type === "press" && item.source === "gdelt") continue;
    const isKnown = told.some(
      (other) => other.type === type && isSameStory(other.title, item.title, name)
    );
    if (type !== "press" && isKnown) continue;
    told.push(item);
    inputs.push({
      ...base,
      severity: severityOf(type, item.title),
      summary: `${LABELS[type]}: ${item.title}`,
      evidence: { event: type, title: item.title },
      ...(item.publisher ? { sourceLabel: item.publisher } : {}),
      sourceUrl: item.sourceUrl,
      sourceRef: item.id,
    });
  }

  const articles = added.filter(({ source, type }) => source === "gdelt" && type === "press");
  if (articles.length >= MIN_COVERAGE) {
    inputs.push({
      ...base,
      severity: "LOW",
      summary: `${articles.length} new articles in the press, such as "${articles[0]!.title}"`,
      evidence: { event: "coverage", titles: articles.slice(0, 15).map(({ title }) => title) },
      sourceLabel: articles[0]!.publisher ?? "Press",
      sourceUrl: articles[0]!.sourceUrl,
      sourceRef: articles[0]!.id,
      event: "coverage",
    });
  }
  return inputs;
}

function severityOf(type: CompanyNewsType, title: string): "LOW" | "MEDIUM" | "HIGH" {
  if (type === "funding") return "HIGH";
  if (type === "press") return "LOW";
  return /\b(?:ceo|chief executive|co-?founder|founder)\b/i.test(title) ? "HIGH" : "MEDIUM";
}

/** One card per story, from its own announcement or the first article. */
function dropRepeats(moves: NewsWithCompetitor[]): NewsWithCompetitor[] {
  const kept: NewsWithCompetitor[] = [];
  for (const item of moves) {
    const twin = kept.findIndex(
      (other) =>
        other.competitorId === item.competitorId &&
        other.type === item.type &&
        isSameStory(other.title, item.title, item.competitor.name)
    );
    if (twin === -1) kept.push(item);
    else if (kept[twin]!.source === "gdelt") kept[twin] = item;
  }
  return kept;
}

function toDTO(news: NewsWithCompetitor): CompanyNewsDTO {
  return {
    id: news.id,
    competitorId: news.competitorId,
    competitorName: news.competitor.name,
    type: news.type as CompanyNewsType,
    title: news.title,
    url: news.sourceUrl,
    publisher: news.publisher,
    source: news.source as CompanySource,
    occurredAt: news.occurredAt?.toISOString() ?? null,
  };
}
