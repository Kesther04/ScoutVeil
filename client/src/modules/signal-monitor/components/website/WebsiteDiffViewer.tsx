import type { ReactElement } from "react";
import { ExternalLink } from "lucide-react";
import DiffText from "../../../../shared/components/DiffText";
import type { WebsiteChange } from "../../types";
import PricingPageSnapshot from "./PricingPageSnapshot";

type WebsiteDiffViewerProps = {
  change: WebsiteChange;
};

/** Everything behind one website change: the plans before and after, the new
 *  posts, and the text that was added and removed. */
export default function WebsiteDiffViewer({ change }: WebsiteDiffViewerProps): ReactElement {
  const { before, after } = change;
  const hasPlans = Boolean(before?.plans.length || after?.plans.length);
  const posts = change.changes.filter((item) => item.kind === "post_published");
  const headline = change.changes.find((item) => item.kind === "headline_rewritten");

  return (
    <div className="flex flex-col gap-4 pt-1">
      {hasPlans && before && after && (
        <div className="flex flex-col sm:flex-row gap-3">
          <PricingPageSnapshot
            label="Before"
            tone="before"
            snapshot={before}
            comparedTo={after.plans}
          />
          <PricingPageSnapshot
            label="After"
            tone="after"
            snapshot={after}
            comparedTo={before.plans}
          />
        </div>
      )}

      {headline && (
        <div className="flex flex-col gap-1 text-sm">
          <p className="text-[#94A3B8] line-through">{headline.from}</p>
          <p className="text-[#E4E2ED]">{headline.to}</p>
        </div>
      )}

      {posts.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {posts.map((post) => (
            <li key={post.url}>
              <a
                href={post.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-start gap-2 text-sm text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
              >
                {post.title}
                <ExternalLink className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#94A3B8]" />
              </a>
            </li>
          ))}
        </ul>
      ) : change.diffLines.length > 0 ? (
        <DiffText lines={change.diffLines} />
      ) : (
        <p className="text-xs text-[#94A3B8]">The text behind this change wasn't kept.</p>
      )}

      {change.sourceUrl && (
        <a
          href={change.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#E4E2ED] transition-colors w-fit"
        >
          Open the live page
          <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </div>
  );
}
