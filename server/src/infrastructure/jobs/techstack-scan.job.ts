import { techStackService } from "../../modules/osint/techstack/techstack.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { runOsintScan } from "./osint-scan";

export const runTechStackScan = (target: ScanTarget) =>
  runOsintScan("techstack-scan", () => techStackService.scanCompetitor(target));
