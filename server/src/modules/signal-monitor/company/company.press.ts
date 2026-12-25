import { setTimeout as sleep } from "timers/promises";
import { SourceError } from "../../../infrastructure/http/public-source";
import { signalSources } from "../../../infrastructure/http/signal-sources";
import { fetchPage } from "../../../infrastructure/scraper/page-fetcher";
import { findLink, isOnSite } from "../../../shared/utils/siteLinks";
import { extractPosts } from "../website/website.blog";
import { scrapeHomepage } from "../website/website.scraper";
import type { CompanySourceStatus, FoundNews } from "./company.types";

const NEWSROOM_LINK = {
  path: /^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/(?:company\/|about\/|resources\/)?(?:newsroom|news|press|press-releases|media|press-room|in-the-news)\/?$/i,
  text: /^(?:newsroom|news|press|press (?:releases|room)|media|in the news|company news)$/i,
};

export type NewsRead = { status: CompanySourceStatus; news: FoundNews[]; retryable?: boolean };

/** Reads the press page a competitor links to from its homepage. */
export async function readNewsroom(domain: string): Promise<NewsRead> {
  const homepage = await scrapeHomepage(domain);
  if (!homepage.ok) return { status: "failed", news: [], retryable: homepage.reason === "timeout" };

  const homeHost = new URL(homepage.finalUrl).hostname;
  const url = findLink(
    homepage.links.filter((link) => isOnSite(link.url, domain, homeHost)),
    NEWSROOM_LINK
  );
  if (!url) return { status: "no_page", news: [] };

  const page = await fetchPage(url);
  if (!page.ok) {
    if (page.reason === "not_found") return { status: "no_page", news: [] };
    return { status: "failed", news: [], retryable: page.reason === "timeout" };
  }
  return {
    status: "read",
    news: extractPosts(page).map(({ title, url: address }) => ({
      source: "newsroom",
      title,
      url: address,
      publisher: domain,
      publishedAt: null,
    })),
  };
}

const GDELT_GAP_MS = 6_000;
let gdeltQueue: Promise<unknown> = Promise.resolve();

/** GDELT allows one request every five seconds, whoever it's for. */
function waitForTurn(): Promise<unknown> {
  const turn = gdeltQueue;
  gdeltQueue = turn.then(() => sleep(GDELT_GAP_MS, undefined, { ref: false }));
  return turn;
}

type GdeltAnswer = {
  articles?: { url: string; title: string; seendate: string; domain: string }[];
};

/** News articles that name a company, from sites worldwide.
 *  https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/ */
export async function readNewsCoverage(name: string): Promise<NewsRead> {
  // Shorter phrases are refused
  const phrase = name.replace(/["()]/g, " ").trim();
  if (phrase.length < 4) return { status: "no_page", news: [] };
  await waitForTurn();
  try {
    const { articles = [] } = await signalSources.gdelt.getJson<GdeltAnswer>("/api/v2/doc/doc", {
      query: `"${phrase}" sourcelang:english`,
      mode: "artlist",
      format: "json",
      maxrecords: "75",
      timespan: "1month",
      sort: "datedesc",
    });
    return {
      status: "read",
      news: articles.flatMap((article): FoundNews[] => {
        if (!/^https?:\/\//i.test(article.url) || !URL.canParse(article.url)) return [];
        return [
          {
            source: "gdelt",
            // Words come with spaces around punctuation: "Rival 's CEO"
            title: article.title
              .replace(/\s+([,.:;!?'’%])/g, "$1")
              .replace(/\s+/g, " ")
              .trim(),
            url: article.url,
            publisher: article.domain,
            publishedAt: readSeenDate(article.seendate),
          },
        ];
      }),
    };
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    // It turns requests down often. Tomorrow's scan covers the same month.
    return { status: "failed", news: [], retryable: false };
  }
}

/** "20261224T153000Z" */
function readSeenDate(value: string): Date | null {
  const iso = value.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, "$1-$2-$3T$4:$5:$6Z");
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}
