// src/modules/competitors/pages/CompetitorsPage.tsx
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import Button from "../../../shared/components/Button";
import { useAddCompetitor } from "../hooks/useAddCompetitor";
import { useCompetitors } from "../hooks/useCompetitors";
import CompetitorList from "../components/CompetitorList";

export default function CompetitorsPage(): ReactElement {
  const openAddCompetitor = useAddCompetitor();
  const { competitors, isLoading, error, organization } = useCompetitors();
  const limit = organization?.competitorLimit;
  const isAtLimit = limit !== undefined && competitors.length >= limit;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-[#94A3B8]">
          {isLoading
            ? "Loading…"
            : `${competitors.length}${limit === undefined ? "" : ` of ${limit}`} tracked ${
                (limit ?? competitors.length) === 1 ? "competitor" : "competitors"
              }`}
          {isAtLimit && organization?.plan === "FREE" && (
            <>
              {". "}
              <Link to="/app/billing" className="text-[#F0B96B] hover:underline underline-offset-2">
                Compare plans
              </Link>
            </>
          )}
        </p>
        <Button
          onClick={openAddCompetitor}
          size="sm"
          disabled={isAtLimit}
          title={isAtLimit ? "You've reached your plan's competitor limit" : undefined}
        >
          <Plus className="w-3.5 h-3.5" />
          Add competitor
        </Button>
      </div>

      <CompetitorList
        competitors={competitors}
        isLoading={isLoading}
        error={error}
        onAddClick={openAddCompetitor}
      />
    </div>
  );
}
