import {
  companyService,
  type CompanyScanResult,
} from "../../modules/signal-monitor/company/company.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { ScanError } from "./scan-error";

export async function runCompanyScan(target: ScanTarget): Promise<CompanyScanResult> {
  const result = await companyService.scanCompetitor(target);
  if (result.outcome === "failed") {
    throw new ScanError("No company news could be read", result.retryable, result);
  }
  return result;
}
