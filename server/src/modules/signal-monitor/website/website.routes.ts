// import { Router } from "express";
// import { websiteController } from "./website.controller";
// import { requireAuth } from "../../../shared/middlewares/auth.middleware";
// import { asyncHandler } from "../../../shared/utils/asyncHandler";

// const router = Router();

// router.use(requireAuth);

// router.post("/scan", asyncHandler(websiteController.triggerScan));
// router.get("/snapshots/:competitorId", asyncHandler(websiteController.getSnapshots));

// export { router as websiteRoutes };

// src/modules/signal-monitor/website/website.routes.ts
import { Router } from "express";
import { websiteController } from "./website.controller";
import { requireAuth } from "../../../shared/middlewares/auth.middleware";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { sessionRateLimiter } from "../../../shared/middlewares/rate-limit.middleware";

const router = Router();

router.get("/", sessionRateLimiter, requireAuth, asyncHandler(websiteController.list));
router.get("/:id", sessionRateLimiter, requireAuth, asyncHandler(websiteController.getById));

export { router as websiteRoutes };
