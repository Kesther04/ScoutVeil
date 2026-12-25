import type { ReactElement } from "react";
import type { CompanySummary } from "../../types";

/** Who the press writes about. Only means something next to each other. */
export default function ShareOfVoiceChart({
  shares,
}: {
  shares: CompanySummary["shareOfVoice"];
}): ReactElement | null {
  const total = shares.reduce((sum, { mentions }) => sum + mentions, 0);
  if (shares.length < 2 || total === 0) return null;
  const largest = shares[0].mentions;

  return (
    <div className="rounded-xl border border-white/10 bg-white/2 px-2 sm:px-3 py-3">
      <table className="w-full text-sm">
        <caption className="text-left text-xs text-[#94A3B8] px-2 pb-2">
          Share of voice: news articles in the last 30 days
        </caption>
        <tbody>
          {shares.map(({ competitorId, competitorName, mentions }) => (
            <tr key={competitorId}>
              <th
                scope="row"
                className="font-normal text-left text-[#E4E2ED] px-2 py-1.5 w-1/4 whitespace-nowrap"
              >
                {competitorName}
              </th>
              <td className="px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <div
                    className="h-2.5 rounded-r bg-[#E8A64A]"
                    style={{ width: `${(mentions / largest) * 80}%` }}
                  />
                  <span className="tabular-nums text-[#E4E2ED]">{mentions}</span>
                  <span className="text-xs tabular-nums text-[#94A3B8]">
                    {Math.round((mentions / total) * 100)}%
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
