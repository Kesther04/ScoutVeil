import type { ReactElement } from "react";
import Badge from "../../../shared/components/Badge";
import { THREAT_LABELS } from "../../../shared/constants/threatLevels";
import type { Threat } from "../types";

const TONES = { low: "neutral", medium: "yellow", high: "red" } as const;

export default function ThreatScoreBadge({ threat }: { threat: Threat }): ReactElement {
  return (
    <Badge tone={TONES[threat.level]} dot>
      <span className="whitespace-nowrap">
        {THREAT_LABELS[threat.level]} threat{" "}
        <span className="tabular-nums">{Math.round(threat.score)}</span>
      </span>
    </Badge>
  );
}
