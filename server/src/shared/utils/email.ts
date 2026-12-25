import { env } from "../../config/env";
import { logger } from "./logger";

type Email = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Sending the same one twice within a day delivers it once. */
  idempotencyKey?: string;
};

/** Sends an email that holds no secrets. Without a key it's only logged. */
export async function sendEmail(email: Email): Promise<void> {
  if (env.RESEND_API_KEY) return deliver(email);
  logger.info(`Email not sent, RESEND_API_KEY is not set: ${email.subject}`);
}

export function escapeHtml(text: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return text.replace(/[&<>"']/g, (character) => entities[character]!);
}

/** Sends through Resend. The only place that knows which provider is used. */
async function deliver({ idempotencyKey, ...email }: Email): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, ...email }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(
      `Resend responded ${response.status}: ${(await response.text()).slice(0, 300)}`
    );
  }
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "production") {
      // Never log the link here: anyone with log access could take the account.
      logger.error("RESEND_API_KEY is not set, so a password reset email was not sent");
    } else {
      logger.info(`[email:dev] Password reset link for ${to}: ${resetUrl}`);
    }
    return;
  }

  const expiry = `This link expires in ${env.PASSWORD_RESET_TTL_MINUTES} minutes. If you didn't ask for it, you can ignore this email.`;
  await deliver({
    to,
    subject: "Reset your ScoutVeil password",
    text: `Set a new ScoutVeil password:\n\n${resetUrl}\n\n${expiry}`,
    html: `<p>Set a new ScoutVeil password:</p><p><a href="${resetUrl}">Reset password</a></p><p>${expiry}</p>`,
  });
}
