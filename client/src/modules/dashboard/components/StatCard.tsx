import type { ReactElement } from "react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

type StatCardProps = { icon: LucideIcon; label: string; value: number; to: string };

/** One number, and the page behind it. */
export default function StatCard({ icon: Icon, label, value, to }: StatCardProps): ReactElement {
  return (
    <Link
      to={to}
      className="rounded-xl border border-white/10 bg-white/2 hover:bg-white/4 transition-colors px-4 sm:px-5 py-4 flex items-center gap-3.5"
    >
      <Icon className="w-4 h-4 text-[#94A3B8] shrink-0" strokeWidth={1.75} />
      <span className="min-w-0">
        <span className="block text-xl font-medium text-[#E4E2ED] leading-none tabular-nums">
          {value}
        </span>
        <span className="block text-xs text-[#94A3B8] mt-1.5">{label}</span>
      </span>
    </Link>
  );
}
