import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { prisma } from "../src/shared/database";
import { startApp, type Session } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
before(async () => {
  app = await startApp();
});
after(() => app.close());

const refresh = (cookies: string) => app.request("POST", "/auth/refresh", { cookies });
const logIn = (email: string, password: string, rememberMe = false) =>
  app.request("POST", "/auth/login", { body: { email, password, rememberMe } });
const remove = (session: Session, confirmation: string) =>
  app.request("DELETE", "/auth/me", { ...session, body: { confirmation } });

test("the name can be changed, and nothing else along with it", async () => {
  const session = await app.register();
  const { status, body } = await app.request("PATCH", "/auth/me", {
    ...session,
    body: { fullName: "  New Name ", email: "other@test.example", role: "ADMIN" },
  });
  assert.equal(status, 200);
  assert.equal(body.user.fullName, "New Name");
  assert.equal(body.user.email, session.email);

  const empty = await app.request("PATCH", "/auth/me", { ...session, body: { fullName: " " } });
  assert.equal(empty.status, 422);
});

test("a new password needs the current one", async () => {
  const session = await app.register();
  const change = (currentPassword: string, newPassword: string) =>
    app.request("POST", "/auth/change-password", {
      ...session,
      body: { currentPassword, newPassword },
    });

  const wrong = await change("not-my-password", "new-password-1");
  assert.equal(wrong.status, 422);
  assert.ok(wrong.body.errors.currentPassword);
  assert.equal((await change("password123", "short")).status, 422);
  assert.equal((await change("password123", "password123")).status, 422);
  assert.equal((await logIn(session.email, "password123")).status, 200);

  assert.equal((await change("password123", "new-password-1")).status, 200);
  assert.equal((await logIn(session.email, "password123")).status, 401);
  assert.equal((await logIn(session.email, "new-password-1")).status, 200);
});

test("changing the password keeps this device and signs out the rest", async () => {
  const session = await app.register();
  const other = await logIn(session.email, "password123");
  const changed = await app.request("POST", "/auth/change-password", {
    ...session,
    body: { currentPassword: "password123", newPassword: "new-password-1" },
  });

  // The other device trying again must not look like theft and end this one
  assert.equal((await refresh(other.cookies)).status, 401);
  assert.equal((await refresh(session.cookies)).status, 401);
  assert.equal((await refresh(changed.cookies)).status, 200);
});

test("signing out other devices keeps this one, for as long as it chose", async () => {
  const { email } = await app.register();
  const other = await logIn(email, "password123");
  const mine = await logIn(email, "password123", true);
  const { status, cookies } = await app.request("POST", "/auth/logout-others", {
    cookies: mine.cookies,
  });

  assert.equal(status, 200);
  assert.equal((await refresh(other.cookies)).status, 401);
  const [token] = await prisma.refreshToken.findMany({ where: { user: { email } } });
  const days = (token!.expiresAt.getTime() - token!.createdAt.getTime()) / 86_400_000;
  assert.ok(days > 29, `${days} days`);
  assert.equal((await refresh(cookies)).status, 200);
});

test("deleting an account takes its organization's data with it", async () => {
  const session = await app.register();
  const { organizationId } = session;
  await prisma.competitor.create({
    data: { organizationId, name: "Rival", domain: "rival.example" },
  });

  assert.equal((await remove(session, "wrong-password")).status, 422);
  assert.equal((await remove(session, "password123")).status, 200);
  assert.equal(await prisma.user.count({ where: { id: session.userId } }), 0);
  assert.equal(await prisma.organization.count({ where: { id: organizationId } }), 0);
  assert.equal(await prisma.competitor.count({ where: { organizationId } }), 0);
  assert.equal((await app.request("GET", "/competitors", session)).status, 401);
});

test("a Google account confirms with its email, having no password", async () => {
  const session = await app.register();
  await prisma.user.update({
    where: { id: session.userId },
    data: { passwordHash: null, authProvider: "GOOGLE" },
  });
  const change = await app.request("POST", "/auth/change-password", {
    ...session,
    body: { currentPassword: "password123", newPassword: "new-password-1" },
  });
  assert.equal(change.status, 409);
  assert.equal((await remove(session, "someone@else.example")).status, 422);
  assert.equal((await remove(session, session.email.toUpperCase())).status, 200);
});

test("the only owner can't leave others behind, but a member can leave", async () => {
  const [owner, member] = await Promise.all([app.register(), app.register()]);
  await prisma.user.update({
    where: { id: member.userId },
    data: { organizationId: owner.organizationId, role: "MEMBER" },
  });

  assert.equal((await remove(owner, "password123")).status, 409);
  assert.equal((await remove(member, "password123")).status, 200);
  const where = { id: owner.organizationId };
  assert.equal(await prisma.organization.count({ where }), 1);
  assert.equal((await remove(owner, "password123")).status, 200);
});

test("account changes need a session", async () => {
  const body = { fullName: "X", confirmation: "x", currentPassword: "x", newPassword: "password1" };
  for (const [method, path] of [
    ["PATCH", "/auth/me"],
    ["DELETE", "/auth/me"],
    ["POST", "/auth/change-password"],
    ["POST", "/auth/logout-others"],
  ] as const) {
    assert.equal((await app.request(method, path, { body })).status, 401, `${method} ${path}`);
  }
});
