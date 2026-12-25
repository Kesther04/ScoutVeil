import type { ThreatLevel } from "@prisma/client";
import type { Registration } from "./whois.types";

export type WhoisFinding = { event: string; summary: string; severity: ThreatLevel };

const DAY_MS = 24 * 60 * 60 * 1000;
const EXPIRING_DAYS = 14;

/** Companies are written in many ways: "Rival, Inc." and "RIVAL INC". */
const normalize = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** What changed between two lookups. A detail missing from one of them wasn't
 *  published that time, which isn't a change. */
export function compareRegistrations(before: Registration, after: Registration): WhoisFinding[] {
  const findings: WhoisFinding[] = [];
  const isNew = (from: string | null, to: string | null): to is string =>
    from !== null && to !== null && normalize(from) !== normalize(to);

  if (isNew(before.registrantOrg, after.registrantOrg)) {
    findings.push({
      event: "owner",
      severity: "HIGH",
      summary: `Domain owner changed from ${before.registrantOrg} to ${after.registrantOrg}`,
    });
  }
  if (isNew(before.registrar, after.registrar)) {
    findings.push({
      event: "registrar",
      severity: "MEDIUM",
      summary: `Domain moved from ${before.registrar} to ${after.registrar}`,
    });
  }
  if (before.expiresAt && after.expiresAt && after.expiresAt > before.expiresAt) {
    findings.push({
      event: "renewed",
      severity: "LOW",
      summary: `Domain renewed until ${after.expiresAt.slice(0, 10)}`,
    });
  }

  const gained = after.status.filter((status) => !before.status.includes(status));
  const dying = gained.find((status) => /pending delete|redemption/.test(status));
  if (dying) {
    findings.push({
      event: "deletion",
      severity: "HIGH",
      summary: `Domain is about to be deleted (${dying})`,
    });
  }
  const isLocked = ({ status }: Registration) =>
    status.some((value) => value.includes("transfer prohibited"));
  if (isLocked(before) && !isLocked(after) && after.status.length > 0) {
    findings.push({
      event: "unlocked",
      severity: "MEDIUM",
      summary: "Domain transfer lock removed, which usually comes before a move or a sale",
    });
  }
  return findings;
}

export function findExpiry({ expiresAt }: Registration, now: Date): WhoisFinding | null {
  if (!expiresAt) return null;
  const daysLeft = (new Date(expiresAt).getTime() - now.getTime()) / DAY_MS;
  if (daysLeft < 0 || daysLeft > EXPIRING_DAYS) return null;
  const day = expiresAt.slice(0, 10);
  return {
    event: `expiring-${day}`,
    severity: "MEDIUM",
    summary: `Domain expires on ${day} and hasn't been renewed`,
  };
}
