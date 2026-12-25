import { Router } from "express";
import { authController } from "./auth.controller";
import { validate } from "../../shared/middlewares/validate.middleware";
import { requireAuth } from "../../shared/middlewares/auth.middleware";
import {
  authRateLimiter,
  loginFailureRateLimiter,
  sessionRateLimiter,
} from "../../shared/middlewares/rate-limit.middleware";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import {
  registerSchema,
  loginSchema,
  googleAuthSchema,
  completeProfileSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  changePasswordSchema,
  deleteAccountSchema,
} from "../../shared/validators/user.validator";

const router = Router();

router.post(
  "/register",
  authRateLimiter,
  validate(registerSchema),
  asyncHandler(authController.register)
);
router.post(
  "/login",
  authRateLimiter,
  validate(loginSchema),
  loginFailureRateLimiter,
  asyncHandler(authController.login)
);
router.post(
  "/google",
  authRateLimiter,
  validate(googleAuthSchema),
  asyncHandler(authController.google)
);

router.post(
  "/complete-profile",
  sessionRateLimiter,
  requireAuth,
  validate(completeProfileSchema),
  asyncHandler(authController.completeProfile)
);

router.post(
  "/forgot-password",
  authRateLimiter,
  validate(forgotPasswordSchema),
  asyncHandler(authController.forgotPassword)
);
router.post(
  "/reset-password",
  authRateLimiter,
  validate(resetPasswordSchema),
  asyncHandler(authController.resetPassword)
);

router.get("/me", sessionRateLimiter, requireAuth, asyncHandler(authController.me));
router.patch(
  "/me",
  sessionRateLimiter,
  requireAuth,
  validate(updateProfileSchema),
  asyncHandler(authController.updateProfile)
);
// Both check the password, so they get the limit that stops guessing
router.delete(
  "/me",
  authRateLimiter,
  requireAuth,
  validate(deleteAccountSchema),
  asyncHandler(authController.deleteAccount)
);
router.post(
  "/change-password",
  authRateLimiter,
  requireAuth,
  validate(changePasswordSchema),
  asyncHandler(authController.changePassword)
);
router.post(
  "/logout-others",
  sessionRateLimiter,
  requireAuth,
  asyncHandler(authController.logoutOthers)
);
router.post("/logout", sessionRateLimiter, asyncHandler(authController.logout));

router.post("/refresh", sessionRateLimiter, asyncHandler(authController.refreshToken));

export { router as authRoutes };
