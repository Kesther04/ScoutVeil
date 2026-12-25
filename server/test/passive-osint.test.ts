import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { OSINT_SOURCES } from "../src/shared/constants/osintSources";

const read = (pattern: string) =>
  globSync(pattern).map((file) => ({ file, code: readFileSync(file, "utf8") }));

const importsOf = (code: string) =>
  [...code.matchAll(/(?:from|import|require)\s*\(?\s*["']([^"']+)["']/g)].map(([, name]) =>
    (name ?? "").replace(/^node:/, "")
  );

test("OSINT code has no way to reach a competitor's servers", () => {
  const files = read("src/modules/osint/**/*.ts");
  assert.ok(files.length > 0);
  for (const { file, code } of files) {
    for (const name of importsOf(code)) {
      assert.doesNotMatch(
        name,
        /^(net|tls|dgram|dns|http|https|http2|child_process)(\/|$)|axios|undici|playwright|\/scraper\/|website\.scraper/,
        file
      );
    }
    assert.doesNotMatch(code, /\bfetch\(|\bWebSocket\b|new PublicSource\(/, file);
  }
});

const BROWSER_GATE = "src/infrastructure/scraper/guard-proxy.ts";

test("only the page fetcher can use the browser's gate", () => {
  const users = read("src/**/*.ts").filter(({ code }) =>
    importsOf(code).some((name) => name.endsWith("/guard-proxy"))
  );
  assert.deepEqual(
    users.map(({ file }) => file),
    ["src/infrastructure/scraper/page-fetcher.ts"]
  );
});

test("nothing in the server opens raw connections or runs scanners", () => {
  for (const { file, code } of read("src/**/*.ts")) {
    const imports = importsOf(code);
    for (const name of ["tls", "dgram", "child_process"]) {
      assert.ok(!imports.includes(name), `${file} imports ${name}`);
    }
    // Checking whether text is an IP address is all "net" is used for, except
    // in the gate that the browser's own page loads go through
    if (imports.includes("net") && file !== BROWSER_GATE) {
      assert.doesNotMatch(code, /createConnection|new Socket|\bconnect\(/, file);
    }
  }
});

test("every OSINT source is a fixed https address", () => {
  for (const { baseUrl } of Object.values(OSINT_SOURCES)) {
    assert.equal(new URL(baseUrl).protocol, "https:");
  }
});
