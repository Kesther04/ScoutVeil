import type { ReactElement } from "react";
import { ExternalLink, type LucideIcon } from "lucide-react";
import { formatDate } from "../../../../shared/utils/formatDate";
import type { CompanyNews } from "../../types";

type NewsCardProps = { news: CompanyNews; icon: LucideIcon; label: string };

/** One piece of news worth its own card, with where it was published. */
export default function NewsCard({ news, icon: Icon, label }: NewsCardProps): ReactElement {
  return (
    <article className="rounded-xl border border-white/10 bg-white/2 p-5">
      <p className="flex items-center gap-2 text-xs text-[#94A3B8]">
        <Icon aria-hidden className="w-3.5 h-3.5 text-[#F0B96B]" strokeWidth={1.75} />
        {label} · {news.competitorName}
      </p>
      <h4 className="text-sm text-[#E4E2ED] leading-relaxed mt-2">{news.title}</h4>
      <p className="flex flex-wrap items-center gap-x-3 text-xs text-[#94A3B8] mt-2">
        {news.occurredAt && <span>{formatDate(news.occurredAt)}</span>}
        <a
          href={news.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 hover:text-[#E4E2ED] transition-colors"
        >
          {news.publisher ?? "Source"}
          <ExternalLink className="w-3 h-3" />
        </a>
      </p>
    </article>
  );
}
