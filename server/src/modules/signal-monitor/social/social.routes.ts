import { Router } from "express";
import { requireAuth } from "../../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../../shared/middlewares/tenant.middleware";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import { socialController } from "./social.controller";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.get("/", asyncHandler(socialController.list));
router.get("/summary", asyncHandler(socialController.summary));

export { router as socialRoutes };
