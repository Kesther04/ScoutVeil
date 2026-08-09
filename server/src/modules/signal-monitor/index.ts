// import { Router } from "express";
// import { websiteRoutes } from "./website/website.routes";
// import { changelogRoutes } from "./change-log/changelog.routes";

// const signalMonitorRouter = Router();

// signalMonitorRouter.use("/website", websiteRoutes);
// signalMonitorRouter.use("/changelog", changelogRoutes);

// export { signalMonitorRouter };

// src/modules/signal-monitor/index.ts
// Only the website sub-feature is implemented so far (v1: homepage +
// pricing page detection). jobs/, reviews/, social/, company/ and
// change-log/ mount here the same way once they exist.
export { websiteRoutes } from "./website/website.routes";
