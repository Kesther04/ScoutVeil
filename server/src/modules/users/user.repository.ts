import type { PasswordReset, Prisma, RefreshToken, User } from "@prisma/client";
import { prisma } from "../../shared/database";
import type { RegisterInput } from "./user.types";

export const userRepository = {
  findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  },

  findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  },

  findByGoogleId(googleId: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { googleId } });
  },

  /** Every account starts as the owner of its own organization. */
  createWithPassword(input: RegisterInput, passwordHash: string): Promise<User> {
    return prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        companyName: input.companyName,
        authProvider: "PASSWORD",
        profileIncomplete: false,
        organization: { create: { name: input.companyName } },
      },
    });
  },

  createWithGoogle(params: {
    email: string;
    fullName: string;
    googleId: string;
    avatarUrl?: string | null;
  }): Promise<User> {
    return prisma.user.create({
      data: {
        email: params.email,
        fullName: params.fullName,
        googleId: params.googleId,
        avatarUrl: params.avatarUrl ?? null,
        authProvider: "GOOGLE",
        profileIncomplete: true,
        // Placeholder until the complete-profile step supplies the real name.
        organization: { create: { name: `${params.fullName}'s workspace` } },
      },
    });
  },

  linkGoogle(id: string, googleId: string, avatarUrl: string | null): Promise<User> {
    return prisma.user.update({ where: { id }, data: { googleId, avatarUrl } });
  },

  completeProfile(id: string, companyName: string): Promise<User> {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: { companyName, profileIncomplete: false },
      });
      if (user.role === "OWNER") {
        await tx.organization.update({
          where: { id: user.organizationId },
          data: { name: companyName },
        });
      }
      return user;
    });
  },

  updatePassword(id: string, passwordHash: string): Promise<User> {
    return prisma.user.update({ where: { id }, data: { passwordHash } });
  },

  updateProfile(id: string, fullName: string): Promise<User> {
    return prisma.user.update({ where: { id }, data: { fullName } });
  },

  /** Removes a user and, if nobody else is in it, their organization with
   *  everything it collected. */
  deleteAccount({ id, organizationId, role }: User): Promise<"deleted" | "last_owner"> {
    return prisma.$transaction(async (tx) => {
      // Two owners leaving at once must not both count the other one
      await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${organizationId} FOR UPDATE`;
      const others = { organizationId, id: { not: id } };
      if ((await tx.user.count({ where: others })) === 0) {
        await tx.organization.delete({ where: { id: organizationId } });
        await tx.scanRun.deleteMany({ where: { organizationId } });
        return "deleted";
      }
      if (
        role === "OWNER" &&
        (await tx.user.count({ where: { ...others, role: "OWNER" } })) === 0
      ) {
        return "last_owner";
      }
      await tx.user.delete({ where: { id } });
      return "deleted";
    });
  },

  // ── Refresh tokens ──────────────────────────────
  saveRefreshToken(userId: string, tokenHash: string, expiresAt: Date): Promise<RefreshToken> {
    return prisma.refreshToken.create({ data: { userId, tokenHash, expiresAt } });
  },

  findRefreshToken(tokenHash: string): Promise<RefreshToken | null> {
    return prisma.refreshToken.findUnique({ where: { tokenHash } });
  },

  /** Signs out one session. Also ends the grace period of tokens this user
   *  rotated recently, so none of them can revive the session. */
  async revokeRefreshToken(tokenHash: string): Promise<void> {
    const token = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!token) return;
    await prisma.$transaction([
      prisma.refreshToken.updateMany({
        where: { id: token.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: token.userId, rotatedAt: { not: null } },
        data: { rotatedAt: null },
      }),
    ]);
  },

  /** Retires a token because it was exchanged for a new one. */
  rotateRefreshToken(tokenHash: string): Promise<Prisma.BatchPayload> {
    const now = new Date();
    return prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: now, rotatedAt: now },
    });
  },

  /** Signs a user out everywhere at their own request. Deleted, not revoked:
   *  a revoked token that turns up again is taken for a stolen one and ends
   *  every session, including the one they start next. */
  async deleteRefreshTokens(userId: string): Promise<void> {
    await prisma.refreshToken.deleteMany({ where: { userId } });
  },

  /** For when a token may have been stolen. */
  async revokeAllRefreshTokens(userId: string): Promise<void> {
    await prisma.$transaction([
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.refreshToken.updateMany({
        where: { userId, rotatedAt: { not: null } },
        data: { rotatedAt: null },
      }),
    ]);
  },

  // ── Password resets ─────────────────────────────
  savePasswordReset(userId: string, tokenHash: string, expiresAt: Date): Promise<PasswordReset> {
    return prisma.passwordReset.create({ data: { userId, tokenHash, expiresAt } });
  },

  findValidPasswordReset(tokenHash: string): Promise<PasswordReset | null> {
    return prisma.passwordReset.findFirst({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
    });
  },

  markPasswordResetUsed(id: string): Promise<PasswordReset> {
    return prisma.passwordReset.update({ where: { id }, data: { usedAt: new Date() } });
  },
};
