import { env } from "../../../config/env";
import { escapeHtml, sendEmail } from "../../../shared/utils/email";
import type { DigestDTO, DigestPeriod } from "./digest.types";

const day = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** One email per person with every competitor in it, busiest first. */
export async function sendDigestEmails(
  readers: { id: string; email: string }[],
  digests: DigestDTO[],
  period: DigestPeriod
): Promise<void> {
  const email = renderDigestEmail(digests, period);
  for (const { id, email: to } of readers) {
    await sendEmail({
      to,
      ...email,
      // A retry after a crash halfway doesn't write to anyone twice
      idempotencyKey: `digest/${id}/${period.end.toISOString()}`,
    });
  }
}

export function renderDigestEmail(
  digests: DigestDTO[],
  period: DigestPeriod
): { subject: string; text: string; html: string } {
  const link = `${env.FRONTEND_URL.replace(/\/+$/, "")}/app/digest`;
  const busy = digests.filter(({ signalCount }) => signalCount > 0);
  const quiet = digests.filter(({ signalCount }) => signalCount === 0);
  // The period ends at midnight, so its last day is the one before
  const week = `${day(period.start)} to ${day(new Date(period.end.getTime() - 1))}`;
  const top = busy[0];
  const subject = top
    ? `${top.competitorName}: ${top.content.headline}`.slice(0, 140)
    : "A quiet week among your competitors";

  const labelOf = ({ level, score, scoreChange }: DigestDTO) => {
    const name = `${level[0]!.toUpperCase()}${level.slice(1)} threat, ${Math.round(score)} of 100`;
    const change = Math.round(scoreChange ?? 0);
    return change === 0 ? name : `${name} (${change > 0 ? "up" : "down"} ${Math.abs(change)})`;
  };
  const quietLine = quiet.length
    ? `Quiet this week: ${quiet.map(({ competitorName }) => competitorName).join(", ")}.`
    : "";

  const text = [
    `Your competitors, ${week}`,
    ...busy.map((digest) =>
      [
        `${digest.competitorName} | ${labelOf(digest)}`,
        digest.content.headline,
        ...digest.content.summary.map((item) => `- ${item.text}`),
        ...digest.content.actions.map(({ title, detail }) => `To do: ${title}. ${detail}`),
      ].join("\n")
    ),
    quietLine,
    `Read it with the evidence behind it: ${link}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const e = escapeHtml;
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1f2430;line-height:1.5">
<p style="color:#6b7280;font-size:13px">Your competitors, ${week}</p>
${busy
  .map(
    (digest) => `<h2 style="font-size:17px;margin:28px 0 2px">${e(digest.competitorName)}</h2>
<p style="color:#6b7280;font-size:13px;margin:0 0 8px">${e(labelOf(digest))}</p>
<p style="margin:0 0 8px"><strong>${e(digest.content.headline)}</strong></p>
<ul style="padding-left:20px;margin:0 0 8px">${digest.content.summary
      .map(({ text: item }) => `<li>${e(item)}</li>`)
      .join("")}</ul>
${digest.content.actions
  .map(
    ({ title, detail }) =>
      `<p style="margin:0 0 6px"><strong>To do: ${e(title)}.</strong> ${e(detail)}</p>`
  )
  .join("")}`
  )
  .join("\n")}
${quietLine ? `<p style="color:#6b7280;margin-top:28px">${e(quietLine)}</p>` : ""}
<p style="margin-top:28px"><a href="${e(link)}" style="color:#b45309">Read it with the evidence behind it</a></p>
</div>`;
  return { subject, text, html };
}
