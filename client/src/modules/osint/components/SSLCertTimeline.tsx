import type { ReactElement } from "react";
import { LockKeyhole } from "lucide-react";
import Select from "../../../shared/components/Select";
import { useQueryParams } from "../../../shared/hooks/useQueryParams";
import { formatDate } from "../../../shared/utils/formatDate";
import { useSSLMonitor } from "../hooks/useSSLMonitor";
import type { Certificate } from "../types";
import OsintEvidenceBadge from "./OsintEvidenceBadge";
import OsintListState from "./OsintListState";

const STATUS = {
  valid: { label: "Valid", bar: "bg-[#94A3B8]/70", text: "text-[#94A3B8]" },
  expiring: { label: "Expires soon", bar: "bg-[#E8A64A]", text: "text-[#F0B96B]" },
  expired: { label: "Expired", bar: "bg-white/15", text: "text-[#94A3B8]" },
} as const;

type DatedCertificate = Certificate & { issuedAt: string; expiresAt: string };

/** Each certificate as a bar from the day it was issued to the day it expires,
 *  all on one time axis. */
export default function SSLCertTimeline({ competitorId }: { competitorId: string }): ReactElement {
  const { params, setParams } = useQueryParams();
  const includeExpired = params.get("show") === "all";
  const list = useSSLMonitor(competitorId, includeExpired);

  const certificates = list.items.filter(
    (item): item is DatedCertificate => item.issuedAt !== null && item.expiresAt !== null
  );
  const now = new Date().getTime();
  const start = Math.min(now, ...certificates.map(({ issuedAt }) => Date.parse(issuedAt)));
  const end = Math.max(now, ...certificates.map(({ expiresAt }) => Date.parse(expiresAt)));
  const toPercent = (time: number) => ((time - start) / Math.max(1, end - start)) * 100;

  return (
    <>
      <div className="mb-3">
        <Select
          label="Show"
          value={includeExpired ? "all" : ""}
          options={[
            { value: "", label: "Valid certificates" },
            { value: "all", label: "Including expired" },
          ]}
          onChange={(value) => setParams({ show: value, page: "" })}
        />
      </div>
      <OsintListState
        list={list}
        icon={LockKeyhole}
        emptyTitle={includeExpired ? "No certificates yet" : "No valid certificates"}
        emptyDescription="Certificates are read from public logs. New ones often come before a launch, and one that isn't renewed can mean something is being shut down."
      >
        <div className="rounded-xl border border-white/10 bg-white/2">
          <div className="flex justify-between gap-4 px-4 sm:px-5 pt-4 pb-2 text-xs text-[#94A3B8] tabular-nums">
            <span>{formatDate(new Date(start))}</span>
            <span>{formatDate(new Date(end))}</span>
          </div>
          <ul className="divide-y divide-white/5">
            {certificates.map((certificate) => {
              const left = toPercent(Date.parse(certificate.issuedAt));
              const width = toPercent(Date.parse(certificate.expiresAt)) - left;
              return (
                <CertificateRow
                  key={certificate.id}
                  certificate={certificate}
                  hideCompetitor={Boolean(competitorId)}
                  bar={{ left, width: Math.max(width, 0.5) }}
                  today={toPercent(now)}
                />
              );
            })}
          </ul>
        </div>
        <p className="text-xs text-[#94A3B8] mt-2">The thin line on each bar is today.</p>
      </OsintListState>
    </>
  );
}

function CertificateRow({
  certificate,
  hideCompetitor,
  bar,
  today,
}: {
  certificate: DatedCertificate;
  hideCompetitor: boolean;
  /** Percentages of the axis. */
  bar: { left: number; width: number };
  today: number;
}): ReactElement {
  const { subject, dnsNames, issuer, issuedAt, expiresAt, status, sourceUrl } = certificate;
  const others = dnsNames.filter((name) => name !== subject).length;
  const dates = `${formatDate(issuedAt)} to ${formatDate(expiresAt)}`;

  return (
    <li className="px-4 sm:px-5 py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-mono text-sm text-[#E4E2ED] break-all" title={dnsNames.join("\n")}>
          {subject ?? dnsNames[0] ?? "Unnamed"}
          {others > 0 && (
            <span className="font-sans text-xs text-[#94A3B8]">
              {" "}
              and {others} other {others === 1 ? "name" : "names"}
            </span>
          )}
        </span>
        <span className={`text-xs shrink-0 ${STATUS[status].text}`}>{STATUS[status].label}</span>
      </div>
      <div role="img" aria-label={dates} title={dates} className="relative h-3 my-2">
        <div
          className={`absolute inset-y-0.5 rounded ${STATUS[status].bar}`}
          style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
        />
        <div className="absolute inset-y-0 w-px bg-[#E4E2ED]" style={{ left: `${today}%` }} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#94A3B8]">
        {!hideCompetitor && <span className="text-[#E4E2ED]">{certificate.competitorName}</span>}
        <span className="tabular-nums">{dates}</span>
        {issuer && <span>{issuer}</span>}
        <OsintEvidenceBadge source="Certificate logs" href={sourceUrl} />
      </div>
    </li>
  );
}
