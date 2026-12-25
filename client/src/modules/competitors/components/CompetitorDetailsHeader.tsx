import { useState } from "react";
import type { ReactElement } from "react";
import { ArrowLeft, Globe, Link2, Pause, Play, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { getErrorMessage } from "../../../services/http";
import Badge from "../../../shared/components/Badge";
import Button from "../../../shared/components/Button";
import Modal from "../../../shared/components/Modal";
import { formatDate } from "../../../shared/utils/formatDate";
import { describeLastScan, listScanProblems } from "../scanStatus";
import type { Competitor, UpdateCompetitorPayload } from "../types";
import ProfilesForm from "./ProfilesForm";

type CompetitorDetailsHeaderProps = {
  competitor: Competitor;
  onTogglePause: () => Promise<void>;
  onRemove: () => Promise<void>;
  onSaveProfiles: (profiles: NonNullable<UpdateCompetitorPayload["profiles"]>) => Promise<void>;
};

export default function CompetitorDetailsHeader({
  competitor,
  onTogglePause,
  onRemove,
  onSaveProfiles,
}: CompetitorDetailsHeaderProps): ReactElement {
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);
  const [isEditingProfiles, setIsEditingProfiles] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isActive = competitor.status === "active";

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setIsBusy(true);
    try {
      await action();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 mb-8">
      <Link
        to="/app/competitors"
        className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#E4E2ED] transition-colors w-fit"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        All competitors
      </Link>

      <div className="flex flex-wrap items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center shrink-0">
          <Globe className="w-5 h-5 text-[#94A3B8]" strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-medium text-[#E4E2ED] truncate">{competitor.name}</h2>
            <Badge tone={isActive ? "green" : "neutral"} dot>
              {isActive ? "Tracking" : "Paused"}
            </Badge>
          </div>
          <p className="text-sm text-[#94A3B8] mt-0.5">
            {competitor.domain} · added {formatDate(competitor.addedAt)} ·{" "}
            {describeLastScan(competitor)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setIsEditingProfiles(true)}>
            <Link2 className="w-3.5 h-3.5" />
            Public pages
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={() => run(onTogglePause)}
          >
            {isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isActive ? "Pause" : "Resume"}
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={isBusy}
            onClick={() => setIsConfirmingRemoval(true)}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove
          </Button>
        </div>
      </div>

      {listScanProblems(competitor).map((problem) => (
        <p key={problem} className="text-xs text-[#E8C24A]">
          {problem}
        </p>
      ))}

      {error && !isConfirmingRemoval && <p className="text-xs text-[#E85A4A]">{error}</p>}

      <Modal
        isOpen={isEditingProfiles}
        onClose={() => setIsEditingProfiles(false)}
        title="Public pages"
        subtitle={`Where to find ${competitor.name} on other sites. Links on their homepage are filled in for you.`}
      >
        <ProfilesForm
          profiles={competitor.profiles}
          onCancel={() => setIsEditingProfiles(false)}
          onSave={async (profiles) => {
            await onSaveProfiles(profiles);
            setIsEditingProfiles(false);
          }}
        />
      </Modal>

      <Modal
        isOpen={isConfirmingRemoval}
        onClose={() => setIsConfirmingRemoval(false)}
        title={`Remove ${competitor.name}?`}
        subtitle="Its full change history is deleted too. This can't be undone."
      >
        {error && <p className="text-xs text-[#E85A4A] mb-4">{error}</p>}
        <div className="flex items-center justify-end gap-3">
          <Button variant="ghost" onClick={() => setIsConfirmingRemoval(false)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isBusy} onClick={() => run(onRemove)}>
            Remove competitor
          </Button>
        </div>
      </Modal>
    </div>
  );
}
