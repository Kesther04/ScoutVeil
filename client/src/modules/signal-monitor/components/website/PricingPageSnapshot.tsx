import type { ReactElement } from "react";
import { formatDate } from "../../../../shared/utils/formatDate";
import type { PageSnapshot, PricingPlan } from "../../types";

type PricingPageSnapshotProps = {
  label: string;
  snapshot: Pick<PageSnapshot, "capturedAt" | "plans">;
  /** Plans on the other side of the change, to mark what differs. */
  comparedTo: PricingPlan[];
  tone: "before" | "after";
};

/** The plans and prices read from a pricing page at one point in time. */
export default function PricingPageSnapshot({
  label,
  snapshot,
  comparedTo,
  tone,
}: PricingPageSnapshotProps): ReactElement {
  const highlight = tone === "after" ? "text-[#4ADE9E]" : "text-[#E85A4A]";
  const isSame = (plan: PricingPlan) =>
    comparedTo.some(({ name, price }) => name === plan.name && price === plan.price);

  return (
    <div className="flex-1 min-w-0 rounded-xl border border-white/10 bg-black/20 p-4">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <p className="text-xs font-medium text-[#E4E2ED]">{label}</p>
        <p className="text-xs text-[#94A3B8]">{formatDate(snapshot.capturedAt)}</p>
      </div>
      {snapshot.plans.length === 0 ? (
        <p className="text-xs text-[#94A3B8]">No plans could be read from the page.</p>
      ) : (
        <dl className="flex flex-col gap-2">
          {snapshot.plans.map((plan) => (
            <div key={plan.name} className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="text-[#94A3B8] truncate">{plan.name}</dt>
              <dd className={`font-mono shrink-0 ${isSame(plan) ? "text-[#E4E2ED]" : highlight}`}>
                {plan.price}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
