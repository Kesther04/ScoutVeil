import { Router } from "express";
import { requireAuth } from "../../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../../shared/middlewares/tenant.middleware";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { websiteController } from "./website.controller";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.get("/", asyncHandler(websiteController.list));
router.get("/:id", asyncHandler(websiteController.getById));

export { router as websiteRoutes };
