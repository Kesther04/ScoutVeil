import { Router } from "express";
import { requireAuth } from "../../shared/middlewares/auth.middleware";
import { apiRateLimiter } from "../../shared/middlewares/rate-limit.middleware";
import { requireRole, requireTenant } from "../../shared/middlewares/tenant.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { updateOrganizationSchema } from "../../shared/validators/organization.validator";
import { orgController } from "./org.controller";

const router = Router();

router.use(apiRateLimiter, requireAuth, requireTenant);

// There is no /organizations/:id on purpose. The organization always comes
// from the session, so there is no ID for a caller to tamper with.
router.get("/current", asyncHandler(orgController.getCurrent));
router.patch(
  "/current",
  requireRole("OWNER", "ADMIN"),
  validate(updateOrganizationSchema),
  asyncHandler(orgController.update)
);
router.get("/current/members", asyncHandler(orgController.listMembers));

export { router as orgRoutes };
