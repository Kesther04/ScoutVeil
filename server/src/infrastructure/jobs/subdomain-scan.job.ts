import { subdomainService } from "../../modules/osint/subdomains/subdomain.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { runOsintScan } from "./osint-scan";

export const runSubdomainScan = (target: ScanTarget) =>
  runOsintScan("subdomain-scan", () => subdomainService.scanCompetitor(target));
