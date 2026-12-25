import { randomUUID } from "crypto";
import type { AddressInfo } from "net";
import { setTimeout as sleep } from "timers/promises";
import app from "../src/app";
import type { FetchedPage } from "../src/infrastructure/scraper/page-fetcher";
import { prisma } from "../src/shared/database";

/** A successfully fetched page, as the scraper returns it. */
export function fakePage(url: string, fields: Partial<FetchedPage> = {}): FetchedPage {
  return {
    ok: true,
    url,
    finalUrl: url,
    status: 200,
    title: "",
    text: "",
    headline: null,
    headings: [],
    links: [],
    embeds: [],
    ...fields,
  };
}

export async function waitFor<T>(check: () => Promise<T | null | undefined | false>): Promise<T> {
  for (let i = 0; i < 100; i++) {
    const value = await check();
    if (value) return value;
    await sleep(50);
  }
  throw new Error("Timed out waiting");
}

export type Session = {
  token: string;
  cookies: string;
  userId: string;
  organizationId: string;
  email: string;
};

/** Starts the real app on a free port. */
export async function startApp() {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  async function request(
    method: string,
    path: string,
    options: { token?: string; cookies?: string; body?: unknown } = {}
  ) {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.cookies ? { Cookie: options.cookies } : {}),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
    const text = await response.text();
    return {
      status: response.status,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      body: (text ? JSON.parse(text) : null) as any,
      cookies: response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(";")[0])
        .join("; "),
    };
  }

  const organizationIds: string[] = [];

  async function register(companyName = "Test Co"): Promise<Session> {
    const email = `${randomUUID()}@test.example`;
    const response = await request("POST", "/auth/register", {
      body: { fullName: "Test User", companyName, email, password: "password123" },
    });
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    organizationIds.push(user.organizationId);
    return {
      token: response.body.tokens.accessToken,
      cookies: response.cookies,
      userId: user.id,
      organizationId: user.organizationId,
      email,
    };
  }

  async function close() {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    // Everything a test creates hangs off an organization it registered.
    await prisma.organization.deleteMany({ where: { id: { in: organizationIds } } });
    await prisma.$disconnect();
  }

  return { request, register, close };
}
