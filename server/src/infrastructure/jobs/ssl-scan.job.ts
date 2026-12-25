import { sslService } from "../../modules/osint/ssl/ssl.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { runOsintScan } from "./osint-scan";

export const runSslScan = (target: ScanTarget) =>
  runOsintScan("ssl-scan", () => sslService.scanCompetitor(target));
