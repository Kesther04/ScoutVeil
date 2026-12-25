import { env } from "../../config/env";
import { AppError } from "../../shared/utils/appError";
import { comparePassword, hashPassword } from "../../shared/utils/password";
import { generateOpaqueToken, hashOpaqueToken, signAccessToken } from "../../shared/utils/token";
import { sendPasswordResetEmail } from "../../shared/utils/email";
import { userRepository } from "./user.repository";
import {
  toPublicUser,
  type ChangePasswordInput,
  type CompleteProfileInput,
  type LoginInput,
  type RegisterInput,
  type UpdateProfileInput,
} from "./user.types";
import { verifyGoogleCredential } from "./jwt.strategy";
import { logger } from "../../shared/utils/logger";
import type { RefreshToken, User as PrismaUser } from "@prisma/client";

/** How long a just-rotated refresh token still works. Covers two tabs (or a
 *  double-mounted React effect) refreshing with the same cookie at once. */
const ROTATION_GRACE_MS = 30 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function buildTokens(user: PrismaUser) {
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  const refresh = generateOpaqueToken();
  return { accessToken, refreshTokenRaw: refresh.raw, refreshTokenHash: refresh.hash };
}

/** Whether "Remember me" was ticked when this session began. */
function isRemembered({ createdAt, expiresAt }: RefreshToken): boolean {
  const ttlDays = (expiresAt.getTime() - createdAt.getTime()) / DAY_MS;
  return ttlDays > env.REFRESH_TOKEN_TTL_DAYS + 0.5;
}

export const authService = {
  async register(input: RegisterInput) {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError("An account with that email already exists.", 409, {
        email: "An account with that email already exists.",
      });
    }

    const passwordHash = await hashPassword(input.password);
    const user = await userRepository.createWithPassword(input, passwordHash);
    return this.issueSession(user, false);
  },

  async login(input: LoginInput) {
    const user = await userRepository.findByEmail(input.email);
    if (!user || !user.passwordHash) {
      throw new AppError("Invalid email or password.", 401);
    }

    const valid = await comparePassword(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError("Invalid email or password.", 401);
    }

    return this.issueSession(user, input.rememberMe);
  },

  async continueWithGoogle(credential: string) {
    const profile = await verifyGoogleCredential(credential);

    let user = await userRepository.findByGoogleId(profile.googleId);
    if (!user) {
      // Allow linking: someone who registered with a password using the same
      // email can also sign in with Google going forward.
      const existing = await userRepository.findByEmail(profile.email);
      if (existing) {
        user = await userRepository.linkGoogle(
          existing.id,
          profile.googleId,
          existing.avatarUrl ?? profile.avatarUrl
        );
      }
    }

    if (!user) {
      user = await userRepository.createWithGoogle(profile);
    }

    return this.issueSession(user, true);
  },

  async completeProfile(userId: string, input: CompleteProfileInput) {
    const user = await userRepository.completeProfile(userId, input.companyName);
    return toPublicUser(user);
  },

  async me(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError("Account not found.", 404);
    }
    return toPublicUser(user);
  },

  async updateProfile(userId: string, input: UpdateProfileInput) {
    await this.me(userId);
    return toPublicUser(await userRepository.updateProfile(userId, input.fullName));
  },

  /** Signs out every other device too: a password is often changed because
   *  someone else may know it. */
  async changePassword(userId: string, input: ChangePasswordInput, refreshTokenRaw?: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw new AppError("Account not found.", 404);
    if (!user.passwordHash) {
      throw new AppError("You sign in with Google, so there's no password to change.", 409);
    }
    if (!(await comparePassword(input.currentPassword, user.passwordHash))) {
      const message = "That isn't your current password.";
      throw new AppError(message, 422, { currentPassword: message });
    }

    await userRepository.updatePassword(userId, await hashPassword(input.newPassword));
    return this.logoutOthers(userId, refreshTokenRaw);
  },

  /** Ends every session and starts a new one for the device that asked. */
  async logoutOthers(userId: string, refreshTokenRaw?: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw new AppError("Account not found.", 404);

    const current = refreshTokenRaw
      ? await userRepository.findRefreshToken(hashOpaqueToken(refreshTokenRaw))
      : null;
    await userRepository.deleteRefreshTokens(userId);
    return this.issueSession(user, current?.userId === userId && isRemembered(current));
  },

  /** `confirmation` is the password or, without one, the account's email. */
  async deleteAccount(userId: string, confirmation: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw new AppError("Account not found.", 404);

    const isConfirmed = user.passwordHash
      ? await comparePassword(confirmation, user.passwordHash)
      : confirmation.trim().toLowerCase() === user.email;
    if (!isConfirmed) {
      const message = user.passwordHash
        ? "That isn't your password."
        : "That isn't this account's email.";
      throw new AppError(message, 422, { confirmation: message });
    }

    if ((await userRepository.deleteAccount(user)) === "last_owner") {
      throw new AppError(
        "You're the only owner, and other people still use this organization.",
        409
      );
    }
  },

  async forgotPassword(email: string) {
    const user = await userRepository.findByEmail(email);
    // Always respond the same way whether or not the account exists, so we
    // don't leak which emails are registered.
    if (!user || user.authProvider === "GOOGLE") {
      return;
    }

    const { raw, hash } = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000);
    await userRepository.savePasswordReset(user.id, hash, expiresAt);

    const resetUrl = `${env.FRONTEND_URL}/auth/reset-password?token=${raw}`;
    // Not awaited: a slower or failing response would reveal that the
    // account exists.
    sendPasswordResetEmail(user.email, resetUrl).catch((error) => {
      logger.error("Password reset email failed", { userId: user.id, error });
    });
  },

  async resetPassword(rawToken: string, newPassword: string) {
    const hash = hashOpaqueToken(rawToken);
    const record = await userRepository.findValidPasswordReset(hash);
    if (!record) {
      throw new AppError("This reset link is invalid or has expired.", 400);
    }

    const passwordHash = await hashPassword(newPassword);
    await userRepository.updatePassword(record.userId, passwordHash);
    await userRepository.markPasswordResetUsed(record.id);
    await userRepository.deleteRefreshTokens(record.userId); // sign out everywhere
  },

  async logout(refreshTokenRaw?: string) {
    if (refreshTokenRaw) {
      await userRepository.revokeRefreshToken(hashOpaqueToken(refreshTokenRaw));
    }
  },

  async refreshToken(refreshTokenRaw?: string) {
    if (!refreshTokenRaw) {
      throw new AppError("Refresh token missing", 401);
    }

    const tokenHash = hashOpaqueToken(refreshTokenRaw);
    const existingToken = await userRepository.findRefreshToken(tokenHash);

    if (!existingToken) {
      throw new AppError("Invalid or expired refresh token", 401);
    }

    // Reuse Detection: If a revoked token is presented, compromise is suspected.
    // Revoke all sessions for this user.
    // A token rotated moments ago is just a concurrent refresh, not theft.
    const inGrace =
      existingToken.rotatedAt !== null &&
      Date.now() - existingToken.rotatedAt.getTime() < ROTATION_GRACE_MS;
    if (existingToken.revokedAt && !inGrace) {
      await userRepository.revokeAllRefreshTokens(existingToken.userId);
      throw new AppError("Security compromise detected. Please sign in again.", 401);
    }

    if (new Date() > existingToken.expiresAt) {
      throw new AppError("Refresh token expired", 401);
    }

    const user = await userRepository.findById(existingToken.userId);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    // Revoke current token (Refresh Token Rotation)
    await userRepository.rotateRefreshToken(tokenHash);

    // Keep the session length the user picked at login.
    return this.issueSession(user, isRemembered(existingToken));
  },

  /** Shared by register/login/google/refresh: mints tokens + persists the refresh token. */
  async issueSession(user: PrismaUser, rememberMe: boolean) {
    const ttlDays = rememberMe
      ? env.REFRESH_TOKEN_TTL_DAYS_REMEMBER_ME
      : env.REFRESH_TOKEN_TTL_DAYS;
    const { accessToken, refreshTokenRaw, refreshTokenHash } = buildTokens(user);
    const expiresAt = new Date(Date.now() + ttlDays * DAY_MS);

    await userRepository.saveRefreshToken(user.id, refreshTokenHash, expiresAt);

    return {
      user: toPublicUser(user),
      accessToken,
      refreshTokenRaw,
      ttlDays,
    };
  },
};
