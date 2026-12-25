import type { ReactElement } from "react";
import { ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import type { SocialAccount, SocialPlatform } from "../../types";
import { PLATFORM_LABELS } from "./platforms";

const NOTES: Record<SocialAccount["status"], string | null> = {
  read: null,
  waiting: "Not checked yet",
  no_profile: "No account known",
  needs_key: "Needs an API key",
  not_allowed: "Link only",
  failed: "Couldn't be read",
};
const PLATFORMS: SocialPlatform[] = ["linkedin", "x", "bluesky"];

/** Which accounts are followed, and how active they are. */
export default function SocialAccounts({ accounts }: { accounts: SocialAccount[] }): ReactElement {
  const competitors = [...new Map(accounts.map((a) => [a.competitorId, a.competitorName]))];

  return (
    <div className="rounded-xl border border-white/10 bg-white/2 px-2 sm:px-3 py-3 overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Posts in the last 30 days by account</caption>
        <thead>
          <tr className="text-xs text-[#94A3B8] text-left">
            <th scope="col" className="font-normal px-2 pb-2">
              Posts in 30 days
            </th>
            {PLATFORMS.map((platform) => (
              <th key={platform} scope="col" className="font-normal px-2 pb-2">
                {PLATFORM_LABELS[platform]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {competitors.map(([id, name]) => (
            <tr key={id}>
              <th scope="row" className="font-normal text-left px-2 py-1.5">
                <Link
                  to={`/app/competitors/${id}`}
                  className="text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
                >
                  {name}
                </Link>
              </th>
              {PLATFORMS.map((platform) => (
                <td key={platform} className="px-2 py-1.5">
                  <Account
                    account={accounts.find(
                      (a) => a.competitorId === id && a.platform === platform
                    )!}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-[#94A3B8] px-2 mt-3">
        LinkedIn doesn't let software read its pages, so its accounts are only linked. Missing an
        account? Add it under Public pages on the competitor's page.
      </p>
    </div>
  );
}

function Account({ account }: { account: SocialAccount }): ReactElement {
  const note = NOTES[account.status];
  const label = note ?? String(account.postsThisMonth);
  if (!account.url) return <span className="text-xs text-[#94A3B8]">{label}</span>;
  return (
    <a
      href={account.url}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1.5 hover:text-[#F0B96B] transition-colors ${
        note ? "text-xs text-[#94A3B8]" : "tabular-nums text-[#E4E2ED]"
      }`}
    >
      {label}
      <ExternalLink className="w-3 h-3 text-[#94A3B8]" />
    </a>
  );
}
