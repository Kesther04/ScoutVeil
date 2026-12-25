import assert from "node:assert/strict";
import dns from "node:dns/promises";
import { createServer, type Server } from "node:http";
import net, { type AddressInfo } from "node:net";
import { after, before, mock, test } from "node:test";
import { scraperConfig } from "../src/config/scraper";
import { ProxyRotator } from "../src/infrastructure/proxy/proxy-rotator";
import { DomainLimiter } from "../src/infrastructure/scraper/domain-limiter";
import { fetchPage } from "../src/infrastructure/scraper/page-fetcher";
import { isPublicAddress, isPublicHost } from "../src/infrastructure/scraper/url-guard";

let server: Server;
let baseUrl: string;
let flakyHits = 0;
let internalHits = 0;

const html = (body: string) => `<!doctype html><title>Test</title><body>${body}</body>`;

before(async () => {
  Object.assign(scraperConfig, {
    allowPrivateHosts: true,
    perDomainDelayMs: 0,
    retryDelayMs: 0,
    settleTimeoutMs: 1_500,
    navigationTimeoutMs: 2_000,
  });
  server = createServer((req, res) => {
    res.setHeader("Content-Type", "text/html");
    switch (req.url) {
      case "/rendered":
        return res.end(
          html(`<div id="cookie-banner">Accept cookies</div><main></main><script>
            setTimeout(() => (document.querySelector("main").textContent = "Pro $49"), 200);
          </script>`)
        );
      case "/missing":
        return res.writeHead(404).end(html("Nothing here"));
      case "/forbidden":
        return res.writeHead(403).end(html("No"));
      case "/challenge":
        return res.end("<!doctype html><title>Just a moment...</title><body>Checking</body>");
      case "/empty":
        return res.end(html(""));
      case "/hang":
        return; // never answers
      case "/flaky":
        flakyHits++;
        return flakyHits === 1 ? req.socket.destroy() : res.end(html("Recovered"));
      case "/to-private":
        return res.writeHead(302, { Location: `${baseUrl}/internal` }).end();
      case "/internal":
        internalHits++;
        res.setHeader("Access-Control-Allow-Origin", "*");
        return res.end("SECRET");
      case "/sneaky":
        return res.end(
          html(`<main>Welcome</main><iframe src="/to-private"></iframe><script>
            fetch("/to-private").then((r) => r.text()).catch(() => "refused")
              .then((text) => (document.querySelector("main").textContent += " " + text));
          </script>`)
        );
      default:
        return res.end(html("Hello"));
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server.closeAllConnections();
  server.close();
});

test("reads client-rendered text and leaves out cookie banners", async () => {
  const result = await fetchPage(`${baseUrl}/rendered`);
  assert.ok(result.ok);
  assert.equal(result.text, "Pro $49");
});

test("every kind of failure is a result with a reason, never a throw", async () => {
  const expected = {
    "/missing": "not_found",
    "/forbidden": "blocked",
    "/challenge": "blocked",
    "/empty": "empty",
    "/hang": "timeout",
  };
  await Promise.all(
    Object.entries(expected).map(async ([path, reason]) => {
      const result = await fetchPage(baseUrl + path);
      assert.equal(result.ok ? "ok" : result.reason, reason, path);
    })
  );
  const unresolvable = await fetchPage("https://does-not-exist.invalid/");
  assert.equal(unresolvable.ok ? "ok" : unresolvable.reason, "dns");
});

test("a dropped connection is retried", async () => {
  const result = await fetchPage(`${baseUrl}/flaky`);
  assert.ok(result.ok);
  assert.equal(flakyHits, 2);
});

test("private addresses are refused", async () => {
  for (const address of [
    "127.0.0.1",
    "10.1.2.3",
    "172.20.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "0.0.0.0",
    "::1",
    "::ffff:10.0.0.1",
    "fd00::1",
    "fe80::1",
    "64:ff9b::10.0.0.1",
    "2002:7f00:1::",
    "2001:db8::1",
    "203.0.113.5",
    "not-an-ip",
  ]) {
    assert.equal(isPublicAddress(address), false, address);
  }
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);

  scraperConfig.allowPrivateHosts = false;
  try {
    assert.equal(await isPublicHost("localhost"), false);
    const result = await fetchPage(baseUrl);
    assert.equal(result.ok ? "ok" : result.reason, "unsafe");
  } finally {
    scraperConfig.allowPrivateHosts = true;
  }
});

/** Makes hostnames look public to our check, while connecting to them ends up
 *  at this machine, where the test server is. */
async function withFakeDns(answers: Record<string, string[]>, run: () => Promise<void>) {
  const asked = new Map<string, number>();
  const lookup = mock.method(dns, "lookup", async (host: string) => {
    const count = asked.get(host) ?? 0;
    asked.set(host, count + 1);
    const known = answers[host] ?? ["93.184.215.14"];
    return [{ address: known[Math.min(count, known.length - 1)]!, family: 4 }];
  });
  const connect = net.connect.bind(net);
  const connecting = mock.method(net, "connect", (options: net.TcpNetConnectOpts) =>
    connect(options.host && options.host in answers ? { ...options, host: "127.0.0.1" } : options)
  );
  scraperConfig.allowPrivateHosts = false;
  try {
    await run();
  } finally {
    scraperConfig.allowPrivateHosts = true;
    lookup.mock.restore();
    connecting.mock.restore();
  }
}

const PUBLIC = "93.184.215.14";

test("a public site can't lead the browser to a private address", async () => {
  await withFakeDns({ "public.test": [PUBLIC] }, async () => {
    const site = baseUrl.replace("127.0.0.1", "public.test");
    assert.ok((await fetchPage(`${site}/`)).ok, "the mapping itself works");

    internalHits = 0;
    const redirected = await fetchPage(`${site}/to-private`);
    assert.equal(redirected.ok ? "ok" : redirected.reason, "unsafe");

    // The page is fine, but its script and frame go somewhere internal
    const page = await fetchPage(`${site}/sneaky`);
    assert.ok(page.ok);
    assert.equal(page.text, "Welcome refused");
    assert.equal(internalHits, 0, "the internal address never heard from us");
  });
});

test("a domain that changes its answer after the check is still refused", async () => {
  await withFakeDns({ "rebind.test": [PUBLIC, "127.0.0.1"] }, async () => {
    internalHits = 0;
    const result = await fetchPage(`${baseUrl.replace("127.0.0.1", "rebind.test")}/internal`);
    assert.equal(result.ok ? "ok" : result.reason, "unsafe");
    assert.equal(internalHits, 0);
  });
});

test("visits to one domain are spaced out, other domains aren't", async () => {
  const limiter = new DomainLimiter(100);
  const startedAt = Date.now();
  const elapsed = async (host: string) => {
    await limiter.waitForTurn(host);
    return Date.now() - startedAt;
  };
  const [first, second, third, other] = await Promise.all([
    elapsed("a.example"),
    elapsed("www.a.example"),
    elapsed("a.example"),
    elapsed("b.example"),
  ]);
  assert.ok(first < 50 && other < 50);
  assert.ok(second >= 95 && third >= 195);
});

test("proxies rotate, and failing ones rest until their cooldown ends", () => {
  const rotator = new ProxyRotator(["http://u:p%40ss@one:1", "http://two:2"], 1_000);
  const first = rotator.next(0)!;
  assert.deepEqual(first, { server: "http://one:1", username: "u", password: "p@ss" });
  assert.equal(rotator.next(0)?.server, "http://two:2");

  rotator.reportFailure(first, 0);
  assert.equal(rotator.next(500)?.server, "http://two:2");
  assert.equal(rotator.next(500)?.server, "http://two:2");
  assert.equal(rotator.next(1_000)?.server, "http://one:1");
  assert.equal(new ProxyRotator([], 1_000).next(), null);
});
