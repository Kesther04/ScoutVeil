import { Router } from "express";
import { requireAuth } from "../../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../../shared/middlewares/tenant.middleware";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { reviewController } from "./review.controller";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.get("/", asyncHandler(reviewController.list));
router.get("/summary", asyncHandler(reviewController.summary));

export { router as reviewRoutes };
