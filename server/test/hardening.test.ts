import assert from "node:assert/strict";
import { readFileSync, globSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { after, before, mock, test } from "node:test";
import expressApp from "../src/app";
import { PublicSource } from "../src/infrastructure/http/public-source";
import { prisma } from "../src/shared/database";
import { rateLimiting } from "../src/shared/middlewares/rate-limit.middleware";
import { runWithLogContext } from "../src/shared/utils/log-context";
import { formatLine, logger, onErrorLogged } from "../src/shared/utils/logger";
import { sanitizeInput } from "../src/shared/utils/sanitize";
import { signAccessToken } from "../src/shared/utils/token";
import { startApp } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
before(async () => {
  app = await startApp();
});
after(() => app.close());

test("typed text loses hidden characters, passwords stay as typed", () => {
  assert.deepEqual(
    sanitizeInput({
      name: "Ac\u0000me\u202E \u200BA&B\nLtd",
      tags: ["a\u0007b", 5, null],
      nested: { newPassword: "p\u200Bw\t", currentPassword: "a\nb" },
    }),
    {
      name: "Acme A&B Ltd",
      tags: ["ab", 5, null],
      nested: { newPassword: "p\u200Bw\t", currentPassword: "a\nb" },
    }
  );
  assert.equal(sanitizeInput("👩‍💻 Zoë"), "👩‍💻 Zoë");
});

test("a name with a NUL in it is stored without it", async () => {
  const session = await app.register();
  const { status, body } = await app.request("PATCH", "/organizations/current", {
    ...session,
    body: { name: "North\u0000wind" },
  });
  assert.equal(status, 200);
  assert.equal(body.data.name, "Northwind");
});

test("requests that make no sense get a 4xx answer in JSON, not a 500", async () => {
  const session = await app.register();
  const expected = {
    "/competitors/%00": 400,
    "/competitors?q=%00": 400,
    "/competitors/%ff": 400,
    "/nothing-here": 404,
  };
  for (const [path, status] of Object.entries(expected)) {
    const answer = await app.request("GET", path, session);
    assert.equal(answer.status, status, path);
    assert.ok(answer.body.message, path);
  }
});

test("a refused body can still be read by the browser, and every answer has an ID", async () => {
  const server = expressApp.listen(0);
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/auth/login`;
  try {
    const answer = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:5173" },
      body: "{oops",
    });
    assert.equal(answer.status, 400);
    assert.equal(answer.headers.get("access-control-allow-origin"), "http://localhost:5173");
    assert.match(answer.headers.get("x-request-id") ?? "", /^[\w-]{36}$/);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test("guessing passwords is stopped, per address and per account", async () => {
  const session = await app.register();
  const server = expressApp.listen(0);
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/auth/login`;
  const attempt = async (address: string, password: string) => {
    const answer = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": address },
      body: JSON.stringify({ email: session.email, password }),
    });
    return answer.status;
  };
  const trustProxy = expressApp.get("trust proxy");
  expressApp.set("trust proxy", 1);
  rateLimiting.enabled = true;
  try {
    assert.equal(await attempt("8.8.4.4", "password123"), 200);
    const oneAddress = [];
    for (let i = 0; i < 11; i++) oneAddress.push(await attempt("8.8.8.8", "wrong-password"));
    assert.deepEqual(oneAddress, [...Array(10).fill(401), 429]);

    // Ten failures so far. Ten more, each from somewhere else, use up the rest
    const manyAddresses = [];
    for (let i = 0; i < 11; i++) manyAddresses.push(await attempt(`9.9.9.${i}`, "wrong-password"));
    assert.deepEqual(manyAddresses, [...Array(10).fill(401), 429]);
  } finally {
    rateLimiting.enabled = false;
    expressApp.set("trust proxy", trustProxy);
    server.closeAllConnections();
    server.close();
  }
});

test("the health check says whether the database answers", async () => {
  assert.deepEqual((await app.request("GET", "/health")).body, { status: "ok" });
  // Prisma's client is a proxy, which mock.method can't handle
  const query = prisma.$queryRaw;
  prisma.$queryRaw = (() => Promise.reject(new Error("down"))) as unknown as typeof query;
  try {
    assert.equal((await app.request("GET", "/health")).status, 503);
  } finally {
    prisma.$queryRaw = query;
  }
});

test("log lines are JSON with context, and never contain secrets", () => {
  const error = new Error("GET https://api.example/v1?KEY=abc123 failed for redis://u:hunter2@h:1");
  const line = runWithLogContext({ requestId: "r1" }, () =>
    formatLine(
      "error",
      "Connecting to postgres://me:hunter2@db/x",
      {
        error,
        apiKey: "abc123",
        nested: { authorization: "Bearer abc123", tokens: 12 },
        note: "sent Bearer abc123",
      },
      true
    )
  );
  const entry = JSON.parse(line);
  assert.equal(entry.requestId, "r1");
  assert.equal(entry.level, "error");
  assert.equal(entry.nested.tokens, 12);
  assert.ok(entry.error.stack);
  assert.doesNotMatch(line, /abc123|hunter2/);
  assert.ok(!line.includes("\n"), "one line each");
});

test("everything logged as an error reaches monitoring, already cleaned", async () => {
  const reported: [string, Record<string, unknown>][] = [];
  onErrorLogged((message, meta) => reported.push([message, meta]));
  const output = mock.method(process.stderr, "write", () => true);
  try {
    const { body, status } = await app.request("GET", "/competitors", {
      // Postgres refuses this ID, which no real token could have
      token: signAccessToken({ sub: "x\u0000" } as never),
    });
    assert.equal(status, 500);
    assert.equal(body.message, "Something went wrong. Please try again.");
    assert.equal(reported.length, 1);
    assert.equal(reported[0]![1].requestId, body.requestId, "the same ID in both places");
    logger.error("Failed", { error: new Error("at postgres://me:hunter2@db") });
    assert.doesNotMatch(JSON.stringify(reported.pop()), /hunter2/);
    logger.warn("not reported");
    assert.equal(reported.length, 1);
  } finally {
    onErrorLogged(undefined);
    output.mock.restore();
  }
});

test("an answer with a NUL in it is read without it, so it can be stored", async () => {
  const text = String.raw`{"a":"x\u0000\u0000y","b":"kept \\u0000"}`;
  const fetching = mock.method(globalThis, "fetch", async () => new Response(text));
  const source = new PublicSource({ name: "Test", baseUrl: "https://source.example" });
  try {
    assert.deepEqual(await source.getJson("/"), { a: "xy", b: String.raw`kept \u0000` });
  } finally {
    fetching.mock.restore();
  }
});

test("no keys are written into the code", () => {
  const files = [
    ...globSync("src/**/*.ts"),
    ...globSync("../client/src/**/*.{ts,tsx}"),
    ".env.example",
    "../client/.env.example",
  ];
  assert.ok(files.length > 100);
  const key =
    /\b(gsk_|re_|sk-|sk_live_|AIza|GOCSPX-|ghp_|xox[bp]-|AKIA)[\w-]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY|:\/\/[^\s:/@"'`$]+:[^\s@"'`$]+@(?!localhost|host)/;
  for (const file of files) {
    const found = readFileSync(file, "utf8").match(key);
    assert.equal(found?.[0].slice(0, 6), undefined, file);
  }
});
