import { whoisService } from "../../modules/osint/whois/whois.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { runOsintScan } from "./osint-scan";

export const runWhoisScan = (target: ScanTarget) =>
  runOsintScan("whois-scan", () => whoisService.scanCompetitor(target));
