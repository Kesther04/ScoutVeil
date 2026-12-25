import { dnsService } from "../../modules/osint/dns/dns.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { runOsintScan } from "./osint-scan";

export const runDnsScan = (target: ScanTarget) =>
  runOsintScan("dns-scan", () => dnsService.scanCompetitor(target));
