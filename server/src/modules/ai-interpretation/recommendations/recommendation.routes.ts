import { Router } from "express";
import { requireAuth } from "../../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../../shared/middlewares/tenant.middleware";
import { validate } from "../../../shared/middlewares/validate.middleware";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { updateRecommendationSchema } from "../../../shared/validators/alert.validator";
import { recommendationController } from "./recommendation.controller";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.get("/", asyncHandler(recommendationController.list));
router.patch(
  "/:id",
  validate(updateRecommendationSchema),
  asyncHandler(recommendationController.update)
);

export { router as recommendationRoutes };
