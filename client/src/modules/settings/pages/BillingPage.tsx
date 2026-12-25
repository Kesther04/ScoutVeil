import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import Badge from "../../../shared/components/Badge";
import ErrorState from "../../../shared/components/ErrorState";
import Loader from "../../../shared/components/Loader";
import { useOrganization, type Organization } from "../../../shared/hooks/useOrganization";

const PLANS = [
  { id: "FREE", name: "Free" },
  { id: "PAID", name: "Paid" },
] as const;

/** The same on both plans: only the number of competitors differs. */
const INCLUDED = [
  "Website, hiring, review, social and news monitoring",
  "Subdomain, DNS, certificate and tech stack records",
  "Weekly AI digest, threat scores and alerts",
];

export default function BillingPage(): ReactElement {
  const { organization, isLoading, error, refetch } = useOrganization();
  if (isLoading) return <Loader label="Loading your plan" />;
  if (error || !organization) return <ErrorState message={error ?? ""} onRetry={refetch} />;

  return (
    <div className="flex flex-col gap-10">
      <CurrentPlan organization={organization} />
      <section aria-labelledby="plans">
        <h2 id="plans" className="text-sm font-medium text-[#E4E2ED] mb-3">
          Plans
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {PLANS.map(({ id, name }) => {
            const isCurrent = id === organization.plan;
            return (
              <div
                key={id}
                className={`rounded-xl border bg-white/2 p-6 ${
                  isCurrent ? "border-[#E8A64A]/40" : "border-white/10"
                }`}
              >
                <div className="flex items-center justify-between gap-3 min-h-6">
                  <h3 className="text-base font-medium text-[#E4E2ED]">{name}</h3>
                  {isCurrent ? (
                    <Badge tone="amber">Your plan</Badge>
                  ) : (
                    id === "PAID" && <Badge>Not on sale yet</Badge>
                  )}
                </div>
                <p className="text-sm text-[#CBD5E1] mt-2">
                  Track up to{" "}
                  <span className="font-medium text-[#E4E2ED]">
                    {organization.planLimits[id]} competitors
                  </span>
                </p>
                <ul className="flex flex-col gap-2.5 mt-5 pt-5 border-t border-white/5">
                  {INCLUDED.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-[#CBD5E1]">
                      <Check aria-hidden className="w-4 h-4 mt-0.5 shrink-0 text-[#94A3B8]" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        {organization.plan === "FREE" && (
          <p className="text-sm text-[#94A3B8] mt-4">
            The paid plan can't be bought yet. You haven't been charged, and no payment details are
            stored.
          </p>
        )}
      </section>
    </div>
  );
}

function CurrentPlan({ organization }: { organization: Organization }): ReactElement {
  const { plan, competitorCount: used, competitorLimit: limit } = organization;
  const left = Math.max(0, limit - used);
  const name = PLANS.find(({ id }) => id === plan)?.name;

  return (
    <section
      aria-label="Your plan"
      className="rounded-xl border border-white/10 bg-white/2 p-6 grid gap-6 md:grid-cols-2 md:items-center"
    >
      <div>
        <p className="text-sm text-[#94A3B8]">{organization.name} is on the</p>
        <p className="text-2xl font-medium text-[#E4E2ED] mt-1">{name} plan</p>
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="text-[#E4E2ED]">
            {used} of {limit} competitors
          </span>
          <Link
            to="/app/competitors"
            className="text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
          >
            Manage
          </Link>
        </div>
        <div
          role="meter"
          aria-label="Competitors tracked"
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(used, limit)}
          aria-valuetext={`${used} of ${limit}`}
          className="h-2 rounded-full bg-white/8 overflow-hidden mt-2.5"
        >
          <div
            className="h-full rounded-full bg-[#E8A64A]"
            style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
          />
        </div>
        <p className="text-xs text-[#94A3B8] mt-2.5">
          {left > 0
            ? `Room for ${left} more`
            : "You've reached the limit. Remove one to track another."}
        </p>
      </div>
    </section>
  );
}
