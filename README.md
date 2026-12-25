# ScoutVeil — AI Competitive Intelligence Platform

ScoutVeil is an AI-powered competitive intelligence platform built for early-stage 
B2B founders who need to know what their competitors are doing — without spending 
hours on manual research.

It owns one problem completely: the information gap between you and your 
competitors. ScoutVeil closes that gap automatically.

## What It Does

- **Signal Monitor** — Tracks competitor websites, pricing pages, and job postings 
  automatically, with a full timestamped change history per competitor
- **OSINT Intelligence Layer** — Passive, public-source monitoring including 
  subdomain discovery via certificate transparency logs, surfacing infrastructure 
  moves before they're publicly announced
- **AI Weekly Digest** — Turns the week's signals into a plain-language brief, 
  readable in under two minutes
- **Threat Scoring** — Every monitored competitor gets a Low / Medium / High 
  threat label with plain-language reasoning behind the score
- **Change History Log** — Full evidence trail per competitor, so you can replay 
  exactly how they've moved over time

## Tech Stack

### Client
- React + TypeScript
- Tailwind CSS
- Vite

### Server
- Express.js + TypeScript
- PostgreSQL
- Prisma ORM
- Playwright (website scraping/diffing)
- Redis + BullMQ (scan queues and scheduling)
- Groq API (AI features)

## Running It Locally

Needs Node 22 and Docker.

```bash
docker compose up -d                 # Postgres on 5433, Redis on 6380

cd server
npm install
cp .env.example .env                 # then fill in the JWT secrets and Google client ID
npm run db:migrate
npx prisma generate
npm run scraper:install              # Chromium for the scraper
npm run db:seed                      # optional demo data, prints a login
npm run dev

cd ../client
npm install
cp .env.example .env
npm run dev
```

Seeing `Redis error ... EPIPE` or `ECONNRESET`? Something other than the compose
Redis is on port 6380, usually a container started by hand with `-p 6380:6380`.
Redis listens on 6379 inside its container, so the mapping has to be `6380:6379`.
Stop that container and run `docker compose up -d redis`.

Useful server commands:

| Command | What it does |
| --- | --- |
| `npm test` | Test suite, against the Docker Postgres and Redis |
| `npm audit --omit=dev` | Known holes in the packages that run in production |
| `npm run queues:status` | Queue sizes, stuck scans and recent failures |
| `npm run scraper:check` | Tries the scraper on five real sites. Pass domains to try your own |
| `npm run worker` | Runs scans in their own process. Set `RUN_WORKERS=false` on the API |

### Adding a new scan type

1. Write the job in `server/src/infrastructure/jobs/`, and record what it finds
   with `changelogRepository.record` so it lands in the shared `signals` table.
2. Register it in `server/src/infrastructure/jobs/index.ts`.

It then gets a worker, runs on its interval from `scanIntervals.ts`, and runs
immediately for new competitors.

### OSINT is passive

Everything about a competitor's infrastructure is read from public records:

| Scan | Source |
| --- | --- |
| Subdomains, certificates | Certificate transparency logs (Cert Spotter, then crt.sh) |
| DNS | Google Public DNS, changes confirmed with Cloudflare DNS |
| Domain registration | RDAP, the successor of WHOIS. Some registries (`.io`, `.co`) publish none |
| Past versions | Internet Archive, monthly captures of the year before tracking began. It often refuses automated reads, in which case only dates and links are listed |
| Tech stack | BuiltWith with a `BUILTWITH_API_KEY`, otherwise the scripts the website scan saw |

Nothing connects to a competitor's own infrastructure: no port scans, TLS
handshakes or hostname guessing. The services OSINT code may talk to are listed in
`server/src/shared/constants/osintSources.ts`, and ESLint and
`test/passive-osint.test.ts` fail on anything else.

### Review sites

Competitors' pages on other sites are found through links on their homepage, and
can be corrected under **Public pages** on the competitor's page.

| Site | How it's read |
| --- | --- |
| G2, Capterra | One plain visit every three days, if `robots.txt` allows it. Both usually turn automated visits away, and are then left alone for 30 days. ScoutVeil doesn't work around blocks |
| Trustpilot | Only through its API, with a `TRUSTPILOT_API_KEY`. Its `robots.txt` allows nothing else |

Reviews are scored by the language model, or by keywords without a `GROQ_API_KEY`.
Who wrote a review is never stored.

### Social posts and company news

| What | Source |
| --- | --- |
| Posts | Bluesky's public API. X with an `X_BEARER_TOKEN` (X charges per post). LinkedIn forbids reading by software, so its pages are only linked |
| Change of direction | Themes in their posts, blog titles and homepage headlines: the last 30 days against the 90 before |
| Funding, leadership, press | Their own newsroom and blog, and news sites through [GDELT](https://www.gdeltproject.org/), which often refuses requests; the next daily scan covers the same month |

### Threat score

Every competitor gets a score from 0 to 100: Low, Medium from 35, High from 70.
It adds up the signals of the last 45 days, where a pricing edit counts far more
than a blog post, older signals fade (half after 12 days), repeats of one kind add
less each time, and an unusual pace raises the result. No language model is
involved: the same signals always give the same score. The signals behind each
score are stored with it. Weights are in
`server/src/shared/constants/signalTypes.ts`. Scores are recalculated shortly after
new signals and once a day.

### Weekly digest

Every Monday at 07:00 UTC each organization gets a digest of the week before, on the
AI Digest page and by email: what each active competitor did, why the threat score
is where it is, what to do about it, and the bigger story when signals of different
kinds point the same way. "Write one now" covers the last seven days.

The language model may only state what the evidence log supports. Each statement
names the signals it rests on, and code checks every number, name and reference
against them. A failed answer goes back with the list of problems, twice at most;
after that, and when no `GROQ_API_KEY` is set, the digest is put together from the
signals' own words. Weeks without signals never reach the model. These checks catch
invented facts, not every weak interpretation, so the signals stay one click away.

`npm run check:digests` in `server/` runs ten made-up competitor histories past the
real model and prints the results. It needs a Groq key and uses about 30 requests, more
when answers have to be corrected.
Emails need `RESEND_API_KEY`; without it they're only logged.

### Alerts and recommendations

A change marked as important (a new price, a funding round, a shift in messaging)
raises an alert. Everything found about a competitor within half a minute is handled
together: each change gets one suggestion for what to do about it, and everyone in the
organization is told in the app and by email, with one email for the lot. The app asks
for new alerts every 30 seconds while its tab is visible. Under Alerts, Preferences,
people choose the channels, the kinds of changes, and whether the weekly digest is
emailed to them.

Suggestions pass the same checks as the digest. Without a language model, or when its
answers fail, a standard suggestion for that kind of change is used. The model knows
nothing about your own product, so read its advice as a starting point.

## Security

| Risk | What is done about it |
| --- | --- |
| One organization reading another's data | The organization comes from the database on every request, never from the client, and every query is limited to it. `test/tenant-isolation.test.ts` tries every endpoint as an outsider |
| Pointing the scraper at internal addresses | The browser can only reach the network through a gate (`guard-proxy.ts`) that looks each host up, refuses private addresses, and connects to the address it checked. Redirects, frames and scripts go through it too. With `SCRAPER_PROXIES`, that proxy makes the connections instead, so only use one that can't reach your network |
| Guessing passwords | 10 attempts per address and 20 failures per account in 15 minutes |
| Flooding the API | 120 requests a minute per address, and 30 new competitors per 15 minutes |
| Malicious input | Every body is checked against a schema, after hidden and control characters are removed. Queries are parameterised, and HTML is escaped where it is shown |
| Leaked keys | Keys live in `.env`, which Git ignores. A test fails when something like a key appears in the code |

Limits are counted in each API process, so running several multiplies them.

## Logs and error monitoring

Logs are one JSON object per line in production and plain text in development.
Every line about a request carries its `requestId`, which is also sent back as the
`X-Request-Id` header; lines about a scan carry the job, scan type and domain.
Passwords, tokens and keys are removed. `LOG_LEVEL=debug` adds every request.

To be told about errors, create two [Sentry](https://sentry.io) projects and set
`SENTRY_DSN` on the server and `VITE_SENTRY_DSN` on the client. Without them errors
are only logged. A site that can't be read is a warning, not an error.

`GET /health` answers 200, or 503 while the database can't be reached. Point an
uptime check at it.

## Built By

Kesther Ogbu — Full-Stack Developer & B2B SaaS Builder  
[kesther.vercel.app](https://kesther.vercel.app)