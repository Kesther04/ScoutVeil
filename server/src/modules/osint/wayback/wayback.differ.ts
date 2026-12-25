import type { WaybackSnapshot } from "@prisma/client";
import { detectChange, type PageChange } from "../../signal-monitor/website/website.differ";
import type { PageContent } from "../../signal-monitor/website/website.types";
import type { ArchivedPageType, CaptureStructure } from "./wayback.types";

/** Compares two captures. Only what can be named counts: a new price, plan or
 *  headline. A month of small text edits is too much to say anything about,
 *  and an old capture can't be loaded again to tell edits from rotation. */
export function compareCaptures(
  pageType: ArchivedPageType,
  previous: PageContent,
  next: PageContent
): PageChange | null {
  const change = detectChange({ pageType, previous, loads: [next] });
  return change?.items.some(({ kind }) => kind !== "content_changed") ? change : null;
}

export function toPageContent(snapshot: WaybackSnapshot): PageContent {
  const { headline = null, headings = [] } =
    (snapshot.structure as Partial<CaptureStructure> | null) ?? {};
  return { text: snapshot.rawContent ?? "", headline, headings, posts: [] };
}
