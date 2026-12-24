import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import { prisma } from "../src/shared/database";
import { generateOpaqueToken } from "../src/shared/utils/token";
import { userRepository } from "../src/modules/users/user.repository";
import { startApp } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
before(async () => {
  app = await startApp();
});
after(() => app.close());

const refresh = (cookies: string) => app.request("POST", "/auth/refresh", { cookies });

test("registering creates an organization owned by the user", async () => {
  const session = await app.register("Acme");
  const { status, body } = await app.request("GET", "/organizations/current", session);

  assert.equal(status, 200);
  assert.equal(body.data.name, "Acme");
  assert.equal(body.data.role, "OWNER");
  assert.equal(body.data.competitorLimit, 3);
});

test("access tokens last ACCESS_TOKEN_TTL minutes, not seconds", async () => {
  const { token } = await app.register();
  const { iat, exp } = jwt.decode(token) as { iat: number; exp: number };
  assert.equal(exp - iat, 15 * 60);
});

test("wrong password is a 401 with a readable message", async () => {
  const { email } = await app.register();
  const { status, body } = await app.request("POST", "/auth/login", {
    body: { email, password: "wrong-password" },
  });
  assert.equal(status, 401);
  assert.equal(body.message, "Invalid email or password.");
});

test("two refreshes at once with the same token both succeed", async () => {
  const session = await app.register();
  const results = await Promise.all([refresh(session.cookies), refresh(session.cookies)]);
  assert.deepEqual(
    results.map((result) => result.status),
    [200, 200]
  );
});

test("reusing an old refresh token signs the user out everywhere", async () => {
  const session = await app.register();
  const next = await refresh(session.cookies);
  await prisma.refreshToken.updateMany({
    where: { userId: session.userId, rotatedAt: { not: null } },
    data: { rotatedAt: new Date(Date.now() - 60_000) },
  });

  assert.equal((await refresh(session.cookies)).status, 401);
  assert.equal((await refresh(next.cookies)).status, 401);
});

test("logging out can't be undone with a recently rotated token", async () => {
  const session = await app.register();
  const next = await refresh(session.cookies);
  await app.request("POST", "/auth/logout", { cookies: next.cookies });

  assert.equal((await refresh(session.cookies)).status, 401);
  assert.equal((await refresh(next.cookies)).status, 401);
});

test("refreshing keeps the session length chosen at login", async () => {
  const { email, userId } = await app.register();
  for (const [rememberMe, days] of [
    [false, 7],
    [true, 30],
  ] as const) {
    await prisma.refreshToken.deleteMany({ where: { userId } });
    const login = await app.request("POST", "/auth/login", {
      body: { email, password: "password123", rememberMe },
    });
    await refresh(login.cookies);
    const latest = await prisma.refreshToken.findFirstOrThrow({
      where: { userId, revokedAt: null },
    });
    const ttl = (latest.expiresAt.getTime() - latest.createdAt.getTime()) / 86_400_000;
    assert.equal(Math.round(ttl), days);
  }
});

test("password reset works once and ends existing sessions", async () => {
  const session = await app.register();
  const { raw, hash } = generateOpaqueToken();
  await userRepository.savePasswordReset(session.userId, hash, new Date(Date.now() + 60_000));
  const reset = () =>
    app.request("POST", "/auth/reset-password", { body: { token: raw, password: "new-password" } });

  assert.equal((await reset()).status, 200);
  assert.equal((await reset()).status, 400);
  assert.equal((await refresh(session.cookies)).status, 401);
  const login = await app.request("POST", "/auth/login", {
    body: { email: session.email, password: "new-password" },
  });
  assert.equal(login.status, 200);
});

test("forgot password answers the same for known and unknown emails", async () => {
  const { email } = await app.register();
  const known = await app.request("POST", "/auth/forgot-password", { body: { email } });
  const unknown = await app.request("POST", "/auth/forgot-password", {
    body: { email: "nobody@test.example" },
  });
  assert.equal(known.status, 200);
  assert.deepEqual(known.body, unknown.body);
});

test("completing a Google profile names the organization", async () => {
  const user = await userRepository.createWithGoogle({
    email: `${Date.now()}-google@test.example`,
    fullName: "Gee",
    googleId: `g-${Date.now()}`,
  });
  await userRepository.completeProfile(user.id, "Gee Labs");
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: user.organizationId } });
  assert.equal(org.name, "Gee Labs");
});

test("members can't rename the organization", async () => {
  const session = await app.register("Before");
  await prisma.user.update({ where: { id: session.userId }, data: { role: "MEMBER" } });
  const response = await app.request("PATCH", "/organizations/current", {
    ...session,
    body: { name: "After" },
  });
  assert.equal(response.status, 403);
});

test("a missing body is a validation error, not a crash", async () => {
  const { status } = await app.request("POST", "/auth/login", { body: undefined });
  assert.equal(status, 422);
});
