import { Router } from "express";
import { requireAuth } from "../../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../../shared/middlewares/rate-limit.middleware";
import { requireTenant } from "../../../shared/middlewares/tenant.middleware";
import { validate } from "../../../shared/middlewares/validate.middleware";
import { asyncHandler } from "../../../shared/utils/asyncHandler";
import {
  alertPreferencesSchema,
  updateAlertSchema,
} from "../../../shared/validators/alert.validator";
import { alertController } from "./alert.controller";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

router.get("/", asyncHandler(alertController.list));
router.post("/read-all", asyncHandler(alertController.markAllRead));
router.get("/preferences", asyncHandler(alertController.getPreferences));
router.patch(
  "/preferences",
  validate(alertPreferencesSchema),
  asyncHandler(alertController.updatePreferences)
);
router.patch("/:id", validate(updateAlertSchema), asyncHandler(alertController.update));

export { router as alertRoutes };
