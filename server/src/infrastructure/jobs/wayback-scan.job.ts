import { waybackService } from "../../modules/osint/wayback/wayback.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { runOsintScan } from "./osint-scan";

export const runWaybackScan = (target: ScanTarget) =>
  runOsintScan("wayback-scan", () => waybackService.scanCompetitor(target));
