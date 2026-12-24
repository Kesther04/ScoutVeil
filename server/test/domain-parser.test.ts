import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDomain } from "../src/shared/utils/domainParser";

test("different spellings resolve to the same competitor", () => {
  for (const input of [
    "https://www.Crayon.co/pricing",
    "crayon.co",
    "  CRAYON.CO/  ",
    "http://crayon.co:8080/a?b=c#d",
    "www.crayon.co.",
  ]) {
    assert.equal(parseDomain(input), "crayon.co", input);
  }
});

test("other subdomains and international names are kept", () => {
  assert.equal(parseDomain("app.crayon.co"), "app.crayon.co");
  assert.equal(parseDomain("www.com"), "www.com");
  assert.equal(parseDomain("münchen.de"), "xn--mnchen-3ya.de");
});

test("things that aren't public domains are rejected", () => {
  for (const input of [
    "",
    "localhost",
    "127.0.0.1",
    "http://169.254.169.254/latest",
    "http://2130706433/",
    "[::1]",
    "someone@crayon.co",
    "ftp://crayon.co",
    "javascript:alert(1)",
    "cray on.co",
    "-bad.co",
  ]) {
    assert.equal(parseDomain(input), null, input);
  }
});
