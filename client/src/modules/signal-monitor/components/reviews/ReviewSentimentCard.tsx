import type { ReactElement } from "react";
import { Star, TrendingDown, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import type { ReviewSummary } from "../../types";
import ReviewSourceBadge from "./ReviewSourceBadge";
import ReviewTrendChart from "./ReviewTrendChart";
import { toPercent } from "./sentiment";

/** A smaller move than this is noise. */
const MIN_POINTS = 5;

/** How one competitor's customers feel, and what they keep bringing up. */
export default function ReviewSentimentCard({ summary }: { summary: ReviewSummary }): ReactElement {
  const { sentiment, usualSentiment, averageRating, total, complaints, praise } = summary;
  const change =
    sentiment !== null && usualSentiment !== null
      ? toPercent(sentiment) - toPercent(usualSentiment)
      : null;
  const needsProfile = summary.sources.some(({ status }) => status === "no_profile");

  return (
    <section className="rounded-xl border border-white/10 bg-white/2 p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <h3 className="text-sm font-medium text-[#E4E2ED]">{summary.competitorName}</h3>
          {total > 0 && (
            <p className="text-xs text-[#94A3B8] mt-1">
              {averageRating !== null && (
                <>
                  <Star className="inline w-3 h-3 mr-1.5 -mt-0.5 fill-current" aria-hidden />
                  {averageRating.toFixed(1)} of 5 ·{" "}
                </>
              )}
              {total} review{total === 1 ? "" : "s"}
            </p>
          )}
        </div>
        {sentiment !== null && (
          <div className="sm:text-right">
            <p className="text-xl font-medium text-[#E4E2ED]">{toPercent(sentiment)}% positive</p>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {change === null ? "in the last 30 days" : <Change points={change} />}
            </p>
          </div>
        )}
      </div>

      {total > 0 ? (
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-[3fr_2fr] mt-4">
          <div>
            <ReviewTrendChart trend={summary.trend} />
          </div>
          <div className="flex flex-col gap-4">
            <Themes title="Recurring complaints" themes={complaints} color="bg-[#E85A4A]" />
            <Themes title="Recurring praise" themes={praise} color="bg-[#4ADE9E]" />
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#94A3B8] mt-2">No reviews read yet.</p>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-5">
        {summary.sources.map((source) => (
          <ReviewSourceBadge key={source.source} {...source} />
        ))}
        {needsProfile && (
          <Link
            to={`/app/competitors/${summary.competitorId}`}
            className="text-xs text-[#94A3B8] hover:text-[#E4E2ED] underline underline-offset-2 transition-colors"
          >
            Add their pages
          </Link>
        )}
      </div>
    </section>
  );
}

function Change({ points }: { points: number }): ReactElement {
  if (Math.abs(points) < MIN_POINTS) return <>about the same as before</>;
  const Icon = points > 0 ? TrendingUp : TrendingDown;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className={`w-3.5 h-3.5 ${points > 0 ? "text-[#4ADE9E]" : "text-[#E85A4A]"}`} />
      {Math.abs(points)} points {points > 0 ? "up" : "down"} on the 90 days before
    </span>
  );
}

function Themes({
  title,
  themes,
  color,
}: {
  title: string;
  themes: { theme: string; count: number }[];
  color: string;
}): ReactElement {
  return (
    <div>
      <h4 className="text-xs text-[#94A3B8] mb-1.5">{title}</h4>
      {themes.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">Nothing comes up twice</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {themes.map(({ theme, count }) => (
            <li key={theme} className="flex items-center gap-2 text-sm text-[#E4E2ED]">
              <span className={`w-1.5 h-1.5 rounded-full ${color}`} />
              {theme}
              <span className="ml-auto text-xs text-[#94A3B8] tabular-nums">{count} reviews</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
