import { Router } from "express";
import { requireAuth } from "../../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../../shared/middlewares/tenant.middleware";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { jobController } from "./job.controller";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.get("/", asyncHandler(jobController.list));
router.get("/departments", asyncHandler(jobController.departments));

export { router as jobRoutes };
