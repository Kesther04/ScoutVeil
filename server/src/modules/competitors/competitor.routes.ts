import { Router } from "express";
import { requireAuth } from "../../shared/middlewares/auth.middleware";
import {
  apiRateLimiter,
  competitorCreateRateLimiter,
} from "../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../shared/middlewares/tenant.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import {
  createCompetitorSchema,
  updateCompetitorSchema,
} from "../../shared/validators/competitor.validator";
import { competitorController } from "./competitor.controller";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.post(
  "/",
  competitorCreateRateLimiter,
  validate(createCompetitorSchema),
  asyncHandler(competitorController.create)
);
router.get("/", asyncHandler(competitorController.list));
router.get("/:id", asyncHandler(competitorController.getById));
router.patch("/:id", validate(updateCompetitorSchema), asyncHandler(competitorController.update));
router.delete("/:id", asyncHandler(competitorController.remove));

export { router as competitorRoutes };

// Mounted separately at /dashboard in app.ts. The summary is a read model over
// competitors and their latest changes, so it lives here rather than in a
// module of its own.
const dashboardRouter = Router();
dashboardRouter.get(
  "/summary",
  apiRateLimiter,
  requireAuth,
  requireTenant,
  asyncHandler(competitorController.dashboardSummary)
);

export { dashboardRouter as dashboardRoutes };
