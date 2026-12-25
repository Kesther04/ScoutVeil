import {
  socialService,
  type SocialScanResult,
} from "../../modules/signal-monitor/social/social.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { ScanError } from "./scan-error";

export async function runSocialScan(target: ScanTarget): Promise<SocialScanResult> {
  const result = await socialService.scanCompetitor(target);
  if (result.outcome === "failed") {
    throw new ScanError("No social account could be read", result.retryable, result);
  }
  return result;
}
