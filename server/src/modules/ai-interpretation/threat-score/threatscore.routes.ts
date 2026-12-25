import { Router } from "express";
import { requireAuth } from "../../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../../shared/middlewares/tenant.middleware";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { threatScoreController } from "./threatscore.controller";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.get("/", asyncHandler(threatScoreController.list));

export { router as threatScoreRoutes };
