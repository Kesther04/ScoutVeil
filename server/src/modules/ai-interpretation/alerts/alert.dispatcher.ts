import { createHash } from "crypto";
import { env } from "../../../config/env";
import { escapeHtml, sendEmail } from "../../../shared/utils/email";
import { alertRepository, type UnsentAlert } from "./alert.repository";

/** Delivers alerts by email. The in-app ones are there as soon as their rows
 *  are: the app asks for them. One email per person holds everything found
 *  about a competitor in one go. Throws when one can't be sent, after trying
 *  the others; the job then runs again for what's left. */
export async function sendAlertEmails(alerts: UnsentAlert[]): Promise<void> {
  const byPerson = new Map<string, UnsentAlert[]>();
  for (const alert of alerts) {
    byPerson.set(alert.userId, [...(byPerson.get(alert.userId) ?? []), alert]);
  }

  let failure: unknown;
  for (const own of byPerson.values()) {
    const ids = own.map(({ id }) => id);
    try {
      await sendEmail({
        to: own[0]!.user.email,
        ...renderAlertEmail(own),
        idempotencyKey: `alerts/${createHash("sha256").update(ids.join()).digest("hex")}`,
      });
      await alertRepository.markSent(ids);
    } catch (error) {
      failure = error;
    }
  }
  if (failure) throw failure;
}

export function renderAlertEmail(
  alerts: Pick<UnsentAlert, "title" | "message" | "competitor" | "signal">[]
): { subject: string; text: string; html: string } {
  const { name } = alerts[0]!.competitor;
  const base = env.FRONTEND_URL.replace(/\/+$/, "");
  const settings = `${base}/app/alerts?tab=preferences`;
  const subject = (
    alerts.length === 1
      ? `${name}: ${alerts[0]!.title}`
      : `${name}: ${alerts.length} important changes`
  )
    // A title comes from someone else's page and must stay on one line
    .replace(/\s+/g, " ")
    .slice(0, 140);

  const text = [
    ...alerts.map(({ title, message, signal }) =>
      [title, `What you could do: ${message}`, signal.sourceUrl].filter(Boolean).join("\n")
    ),
    `All alerts: ${base}/app/alerts`,
    `Choose what you're alerted to: ${settings}`,
  ].join("\n\n");

  const e = escapeHtml;
  const isWebLink = (url: string | null): url is string => /^https?:\/\//i.test(url ?? "");
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1f2430;line-height:1.5">
<p style="color:#6b7280;font-size:13px">${e(name)}</p>
${alerts
  .map(
    ({ title, message, signal }) => `<p style="margin:20px 0 4px"><strong>${e(title)}</strong></p>
<p style="margin:0 0 4px">What you could do: ${e(message)}</p>
${isWebLink(signal.sourceUrl) ? `<p style="margin:0;font-size:13px"><a href="${e(signal.sourceUrl)}" style="color:#b45309">See the source</a></p>` : ""}`
  )
  .join("\n")}
<p style="margin-top:28px;font-size:13px;color:#6b7280"><a href="${e(`${base}/app/alerts`)}" style="color:#b45309">All alerts</a> · <a href="${e(settings)}" style="color:#6b7280">Choose what you're alerted to</a></p>
</div>`;
  return { subject, text, html };
}
