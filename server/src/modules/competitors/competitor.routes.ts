// import { Router } from "express";
// import { competitorController } from "./competitor.controller";
// import { requireAuth } from "../../shared/middlewares/auth.middleware";
// import { validate } from "../../shared/middlewares/validate.middleware";
// import { asyncHandler } from "../../shared/utils/asyncHandler";
// import { competitorSchema } from "../../shared/validators/competitor.validator";

// const router = Router();

// router.use(requireAuth);

// router.get("/", asyncHandler(competitorController.getAll));
// router.get("/:id", asyncHandler(competitorController.getById));
// router.post("/", validate(competitorSchema), asyncHandler(competitorController.create));
// router.patch("/:id", validate(competitorSchema.partial()), asyncHandler(competitorController.update));
// router.delete("/:id", asyncHandler(competitorController.delete));

// export { router as competitorRoutes };

// src/modules/competitors/competitor.routes.ts
import { Router } from "express";
import { competitorController } from "./competitor.controller";
import { validate } from "../../shared/middlewares/validate.middleware";
import { requireAuth } from "../../shared/middlewares/auth.middleware";
import { sessionRateLimiter } from "../../shared/middlewares/rate-limit.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { createCompetitorSchema } from "../../shared/validators/competitor.validator";

const router = Router();

router.post(
  "/",
  sessionRateLimiter,
  requireAuth,
  validate(createCompetitorSchema),
  asyncHandler(competitorController.create)
);
router.get("/", sessionRateLimiter, requireAuth, asyncHandler(competitorController.list));
router.get(
  "/:id",
  sessionRateLimiter,
  requireAuth,
  asyncHandler(competitorController.getById)
);
router.delete(
  "/:id",
  sessionRateLimiter,
  requireAuth,
  asyncHandler(competitorController.remove)
);

export { router as competitorRoutes };

// Mounted separately at /dashboard in app.ts — no dedicated dashboard
// module exists in the server tree, and this summary is really just a
// read-model over competitors + their latest changes, so it lives here.
const dashboardRouter = Router();
dashboardRouter.get(
  "/summary",
  sessionRateLimiter,
  requireAuth,
  asyncHandler(competitorController.dashboardSummary)
);

export { dashboardRouter as dashboardRoutes };
