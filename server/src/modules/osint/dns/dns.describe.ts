import type { ThreatLevel } from "@prisma/client";
import { isSpf, serviceOf, spfSenders, verifiedService } from "./dns.providers";
import type { RecordChange } from "./dns.types";

export type DnsFinding = { summary: string; severity: ThreatLevel };

/** Puts one type's change into words. `everSeen` holds all past values. */
export function describeChange(change: RecordChange, everSeen: Set<string>): DnsFinding[] {
  const { type, before, added, removed } = change;
  switch (type) {
    case "NS":
      return [describeMove(change, "DNS hosting", "Nameservers")];
    case "MX":
      return [describeMove(change, "Email", "Mail servers")];
    case "CNAME": {
      const [target] = added;
      const [old] = removed;
      if (!target) return [{ severity: "LOW", summary: `www no longer points to ${old}` }];
      return [
        { severity: "LOW", summary: `www now points to ${target}${old ? ` (was ${old})` : ""}` },
      ];
    }
    case "CAA": {
      const parts = [
        ...(added.length ? [`added ${added.join(", ")}`] : []),
        ...(removed.length ? [`removed ${removed.join(", ")}`] : []),
      ];
      return [
        { severity: "LOW", summary: `Certificate issuing rules changed: ${parts.join("; ")}` },
      ];
    }
    case "A":
    case "AAAA": {
      // Sites behind a CDN move between its networks all the time
      const isNew = added.filter((network) => !everSeen.has(network));
      if (isNew.length === 0 || before.some((network) => !removed.includes(network))) return [];
      return [{ severity: "LOW", summary: `Website moved to a new network: ${isNew.join(", ")}` }];
    }
    case "TXT":
      return describeText(added, removed);
  }
}

/** "Email moved from Google Workspace to Microsoft 365" */
function describeMove(change: RecordChange, what: string, records: string): DnsFinding {
  const { before, added, removed } = change;
  const servicesOf = (hosts: string[]) => [...new Set(hosts.map(serviceOf))];
  const after = [...before.filter((host) => !removed.includes(host)), ...added];
  const [from, to] = [servicesOf(before), servicesOf(after)];

  if (after.length === 0) {
    return { severity: "HIGH", summary: `${records} removed (was ${from.join(", ")})` };
  }
  if (before.length === 0)
    return { severity: "MEDIUM", summary: `${what} set up with ${to.join(", ")}` };
  if (from.join() === to.join()) {
    return { severity: "LOW", summary: `${records} changed, still with ${to.join(", ")}` };
  }
  return {
    severity: "MEDIUM",
    summary: `${what} moved from ${from.join(", ")} to ${to.join(", ")}`,
  };
}

function describeText(added: string[], removed: string[]): DnsFinding[] {
  const findings: DnsFinding[] = [];
  const low = (summary: string) => findings.push({ severity: "LOW", summary });

  const senders = (records: string[]) => records.filter(isSpf).flatMap(spfSenders);
  const [sendersBefore, sendersAfter] = [senders(removed), senders(added)];
  for (const name of sendersAfter.filter((sender) => !sendersBefore.includes(sender))) {
    low(`${name} can now send email for the domain`);
  }
  for (const name of sendersBefore.filter((sender) => !sendersAfter.includes(sender))) {
    low(`${name} can no longer send email for the domain`);
  }
  if (findings.length === 0 && [...added, ...removed].some(isSpf)) {
    low("Rules for who can send email for the domain changed");
  }

  // A renewed token is one record out and one in for the same tool
  const toolsOf = (records: string[]) => new Set(records.map(verifiedService));
  const [toolsAdded, toolsRemoved] = [toolsOf(added), toolsOf(removed)];
  for (const tool of toolsAdded) {
    if (tool && !toolsRemoved.has(tool)) low(`Domain verified with ${tool}`);
  }
  for (const tool of toolsRemoved) {
    if (tool && !toolsAdded.has(tool)) low(`Domain verification for ${tool} removed`);
  }

  const isOther = (text: string) => !isSpf(text) && !verifiedService(text);
  for (const text of added.filter(isOther)) low(`TXT record added: ${shorten(text)}`);
  for (const text of removed.filter(isOther)) low(`TXT record removed: ${shorten(text)}`);
  return findings;
}

const shorten = (text: string) => (text.length > 120 ? `${text.slice(0, 117)}...` : text);

/** For the records list. */
export function describeService(type: string, value: string): string | null {
  if (type === "TXT") return isSpf(value) ? spfSenders(value).join(", ") : verifiedService(value);
  if (!["NS", "MX", "CNAME"].includes(type)) return null;
  const service = serviceOf(value);
  return value.endsWith(service) ? null : service;
}
