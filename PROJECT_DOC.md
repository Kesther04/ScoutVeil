Product Name: ScoutVeil
Product Category: Competitive Intelligence SaaS Platform


LOGICAL STRUCTURE (the simple picture)

ScoutVeil does three things in a loop: **watch** competitors, **record** what changed, **explain** what it means.

```
        User  (belongs to an Organization, tracks Competitors)
          │
          ▼
   1. WATCH  ──────────►  2. RECORD  ──────────►  3. EXPLAIN
   signal-monitor         signals table           ai-interpretation
   + osint                (the evidence log)

   website, jobs,         what changed, when,     threat score (0 to 100)
   reviews, social,       how serious, and        alerts + suggested actions
   company news,          the evidence            weekly digest
   public records
          ▲                                              │
          └───────── who to track, what to check ────────┘
```

How the code is layered:

```
   React client  ──►  Express API  ──►  PostgreSQL   (the saved data)
                          │
                          ├──►  Outside (Google sign-in, password reset emails)
                          └──►  Redis   (queues for background jobs)
                                  │
                                  ▼
                               Workers  ──►  PostgreSQL
                                  │
                                  └──►  Outside   (competitors' sites, public records,
                                                   AI model, email)

   Inside the API:  routes → controller → service → repository → database
   Workers run in the same process as the API, or on their own with worker.ts
```

What happens when something changes:

```
   Competitor added       →  run every scan now
   Public pages changed   →  run the review and social scans now
   Signal found           →  recalculate the threat score
   Important signal       →  also suggest an action, then alert people in the app and by email

   On a schedule:  scans that are due (checked every 5 minutes), all threat scores (daily),
   the weekly digest (Mondays 07:00 UTC)
```


FRONTEND STRUCTURE
```
client/
├── .env.example, .prettierignore, eslint.config.js, index.html, package-lock.json, package.json,
│   README.md, tsconfig.app.json, tsconfig.json, tsconfig.node.json, vercel.json, vite.config.ts
├── public/
│   └── favicon.svg, icons.svg, logo.svg
└── src/
    ├── app/
    │   ├── App.tsx, DashboardShell.tsx, ErrorPage.tsx, FallBack.tsx, Home.tsx, layout.tsx,
    │   │   main.tsx, router.tsx
    │   └── legal/   # terms and privacy policy
    │       └── LegalPage.tsx, PrivacyPage.tsx, TermsPage.tsx, TextLink.tsx
    ├── assets/
    │   └── hero.jpeg, hero.png, hero2.jpeg, hero3.jpeg, hero_img.jpeg, react.svg, vite.svg
    ├── modules/
    │   ├── ai-interpretation/   # 3. digest, threat scores, alerts
    │   │   ├── api.ts, categories.ts, index.ts, types.ts
    │   │   ├── components/
    │   │   │   └── ActionRecommendationCard.tsx, AlertPreferencesForm.tsx, AlertRow.tsx,
    │   │   │       CitedSignals.tsx, NarrativeSummary.tsx, RealTimeAlertToast.tsx,
    │   │   │       SignalOrigin.tsx, ThreatScoreBadge.tsx, ThreatScoreBreakdown.tsx,
    │   │   │       ThreatTrend.tsx, WeeklyDigestCard.tsx
    │   │   ├── context/
    │   │   │   └── AlertsContext.ts, AlertsProvider.tsx
    │   │   ├── hooks/
    │   │   │   └── useAlerts.ts, useNarratives.ts, useRealTimeAlerts.ts, useRecommendations.ts,
    │   │   │       useThreatScore.ts, useWeeklyDigest.ts
    │   │   └── pages/
    │   │       └── AlertsPage.tsx, DigestPage.tsx
    │   ├── auth/
    │   │   ├── api.ts, index.ts, types.ts
    │   │   ├── components/
    │   │   │   └── AuthMisc.tsx, AuthShell.tsx, CompleteProfileForm.tsx, ForgotPasswordForm.tsx,
    │   │   │       FormField.tsx, GoogleButton.tsx, LoginForm.tsx, PasswordField.tsx,
    │   │   │       ProtectedRoute.tsx, RegisterForm.tsx, ResetPasswordForm.tsx
    │   │   ├── context/
    │   │   │   └── AuthContext.tsx, authContextValue.ts
    │   │   ├── hooks/
    │   │   │   └── useAuth.ts
    │   │   └── pages/
    │   │       └── AuthPage.tsx
    │   ├── competitors/   # add and manage competitors
    │   │   ├── api.ts, index.ts, scanStatus.ts, types.ts
    │   │   ├── components/
    │   │   │   └── CompetitorCard.tsx, CompetitorDetailsHeader.tsx, CompetitorForm.tsx,
    │   │   │       CompetitorList.tsx, ProfilesForm.tsx
    │   │   ├── context/
    │   │   │   └── competitorsContextValue.ts, CompetitorsProvider.tsx
    │   │   ├── hooks/
    │   │   │   └── useAddCompetitor.ts, useCompetitor.ts, useCompetitors.ts
    │   │   └── pages/
    │   │       └── CompetitorDetailsPage.tsx, CompetitorsPage.tsx
    │   ├── dashboard/   # overview, and the first-run screens
    │   │   ├── api.ts, index.ts, types.ts
    │   │   ├── components/
    │   │   │   └── CompetitorOverviewGrid.tsx, FirstChecks.tsx, FirstRun.tsx,
    │   │   │       RecentActivityFeed.tsx, StatCard.tsx, TopThreatCard.tsx
    │   │   ├── hooks/
    │   │   │   └── useDashboardSummary.ts
    │   │   └── pages/
    │   │       └── DashboardPage.tsx
    │   ├── osint/   # 2. public records
    │   │   ├── api.ts, index.ts, types.ts
    │   │   ├── components/
    │   │   │   └── DNSChangeLog.tsx, OsintEvidenceBadge.tsx, OsintListState.tsx,
    │   │   │       SSLCertTimeline.tsx, SubdomainDiscoveryList.tsx, TechStackFingerprint.tsx,
    │   │   │       WaybackDiffViewer.tsx, WhoisHistoryCard.tsx
    │   │   ├── hooks/
    │   │   │   └── useDNSMonitor.ts, useOsintList.ts, useSSLMonitor.ts, useSubdomains.ts,
    │   │   │       useTechFingerprint.ts, useWaybackDiff.ts, useWhoisHistory.ts
    │   │   └── pages/
    │   │       └── OsintPage.tsx
    │   ├── search/   # search box in the top bar
    │   │   ├── api.ts, index.ts, types.ts
    │   │   ├── components/
    │   │   │   └── GlobalSearch.tsx
    │   │   └── hooks/
    │   │       └── useSearch.ts
    │   ├── settings/   # account, organization and billing pages
    │   │   ├── api.ts, index.ts, types.ts
    │   │   ├── components/
    │   │   │   └── DeleteAccount.tsx, OrganizationForm.tsx, OtherDevices.tsx, PasswordForm.tsx,
    │   │   │       ProfileForm.tsx, SaveRow.tsx, SettingsSection.tsx
    │   │   ├── hooks/
    │   │   │   └── useSave.ts
    │   │   └── pages/
    │   │       └── BillingPage.tsx, SettingsPage.tsx
    │   └── signal-monitor/   # 1. website, jobs, reviews, social, company news
    │       ├── api.ts, index.ts, labels.ts, types.ts
    │       ├── components/
    │       │   ├── ChangeHistoryTimeline.tsx, CompetitorFilter.tsx, HistoryEntryRow.tsx
    │       │   ├── company/
    │       │   │   └── CompanyTab.tsx, ExecutiveChangeCard.tsx, FundingUpdateCard.tsx,
    │       │   │       NewsCard.tsx, PressMentionList.tsx, ShareOfVoiceChart.tsx
    │       │   ├── jobs/
    │       │   │   └── DepartmentBreakdownChart.tsx, JobPostingCard.tsx, JobPostingList.tsx,
    │       │   │       JobsTab.tsx
    │       │   ├── reviews/
    │       │   │   └── ReviewList.tsx, ReviewSentimentCard.tsx, ReviewSourceBadge.tsx,
    │       │   │       ReviewsTab.tsx, ReviewTrendChart.tsx, sentiment.ts
    │       │   ├── social/
    │       │   │   └── NarrativeShiftAlert.tsx, platforms.ts, SocialAccounts.tsx,
    │       │   │       SocialSignalFeed.tsx, SocialTab.tsx
    │       │   └── website/
    │       │       └── PricingPageSnapshot.tsx, WebsiteChangeCard.tsx, WebsiteDiffViewer.tsx,
    │       │           WebsiteTab.tsx
    │       ├── hooks/
    │       │   └── useChangeHistory.ts, useCompanySignals.ts, useJobPostings.ts,
    │       │       useReviewSentiment.ts, useSocialSignals.ts, useWebsiteChanges.ts
    │       └── pages/
    │           └── ChangeHistoryPage.tsx, SignalMonitorPage.tsx
    ├── services/   # API client, error reporting
    │   └── client.ts, http.ts, monitoring.ts
    ├── shared/
    │   ├── components/
    │   │   └── Badge.tsx, Button.tsx, DateField.tsx, DiffText.tsx, EmptyState.tsx, ErrorState.tsx,
    │   │       Input.tsx, Loader.tsx, Logo.tsx, Modal.tsx, Pagination.tsx, SearchField.tsx,
    │   │       Select.tsx, Table.tsx, Tabs.tsx
    │   ├── constants/
    │   │   └── departments.ts, osintSources.ts, threatLevels.ts, tokenStore.ts
    │   ├── hooks/
    │   │   └── useAsyncData.ts, useDebounce.ts, useOrganization.ts, useQueryParams.ts
    │   └── utils/
    │       └── diff.ts, formatDate.ts, formatDomain.ts
    ├── styles/
    │   └── index.css
    └── types/
        └── global.d.ts
```


BACKEND STRUCTURE
```
server/
├── .env.example, .prettierignore, eslint.config.mjs, package-lock.json, package.json,
│   prisma.config.ts, tsconfig.json
├── prisma/
│   ├── schema.prisma, seed.ts
│   └── migrations/   # one folder per database migration
├── src/
│   ├── app.ts, server.ts, worker.ts
│   ├── config/
│   │   └── ai.ts, database.ts, env.ts, osint.ts, scheduler.ts, scraper.ts, signals.ts, storage.ts
│   ├── infrastructure/   # everything that runs behind the API
│   │   ├── monitoring.ts, runtime.ts
│   │   ├── ai/   # language model
│   │   │   └── groq.ts
│   │   ├── events/   # subscribers.ts lists who reacts to what
│   │   │   └── alert.events.ts, competitor.events.ts, event-channel.ts, signal.events.ts,
│   │   │       subscribers.ts
│   │   ├── http/   # outside services the scans read
│   │   │   └── osint-sources.ts, public-source.ts, signal-sources.ts
│   │   ├── jobs/   # what each background job does; index.ts lists the scans
│   │   │   └── alert.job.ts, company-scan.job.ts, dns-scan.job.ts, index.ts,
│   │   │       job-posting-scan.job.ts, osint-scan.ts, review-scan.job.ts, scan-error.ts,
│   │   │       scan-history.ts, scan-runner.ts, scan-scheduler.job.ts, social-scan.job.ts,
│   │   │       ssl-scan.job.ts, subdomain-scan.job.ts, techstack-scan.job.ts, threat-score.job.ts,
│   │   │       wayback-scan.job.ts, website-scan.job.ts, weekly-digest.job.ts, whois-scan.job.ts
│   │   ├── proxy/
│   │   │   └── proxy-rotator.ts
│   │   ├── queues/   # BullMQ + Redis
│   │   │   └── alert.queue.ts, connection.ts, digest.queue.ts, index.ts, job-scan.queue.ts,
│   │   │       osint-scan.queue.ts, review-scan.queue.ts, scan-dispatcher.ts, scan-job.types.ts,
│   │   │       social-scan.queue.ts, threat-score.queue.ts, website-scan.queue.ts, workers.ts
│   │   └── scraper/   # page loading, robots.txt, rate limits, address checks
│   │       └── domain-limiter.ts, guard-proxy.ts, page-fetcher.ts, robots.ts, url-guard.ts
│   ├── modules/
│   │   ├── ai-interpretation/   # 3. explain what it means
│   │   │   ├── ask-with-checks.ts, default-actions.ts, evidence.ts, index.ts
│   │   │   ├── alerts/
│   │   │   │   └── alert.controller.ts, alert.dispatcher.ts, alert.repository.ts, alert.routes.ts,
│   │   │   │       alert.service.ts, alert.types.ts
│   │   │   ├── digest/
│   │   │   │   └── digest.ai.ts, digest.controller.ts, digest.email.ts, digest.parser.ts,
│   │   │   │       digest.prompt.ts, digest.repository.ts, digest.routes.ts, digest.rules.ts,
│   │   │   │       digest.service.ts, digest.types.ts
│   │   │   ├── narrative/
│   │   │   │   └── narrative.ai.ts, narrative.controller.ts, narrative.repository.ts,
│   │   │   │       narrative.routes.ts, narrative.service.ts, narrative.types.ts
│   │   │   ├── recommendations/
│   │   │   │   └── recommendation.ai.ts, recommendation.controller.ts,
│   │   │   │       recommendation.repository.ts, recommendation.routes.ts,
│   │   │   │       recommendation.service.ts, recommendation.types.ts
│   │   │   └── threat-score/
│   │   │       └── threatscore.calculator.ts, threatscore.controller.ts, threatscore.repository.ts,
│   │   │           threatscore.routes.ts, threatscore.service.ts, threatscore.types.ts
│   │   ├── competitors/   # competitors, and the dashboard summary
│   │   │   └── competitor.controller.ts, competitor.repository.ts, competitor.routes.ts,
│   │   │       competitor.service.ts, competitor.types.ts, index.ts
│   │   ├── organizations/   # the tenant everything belongs to
│   │   │   └── index.ts, org.controller.ts, org.repository.ts, org.routes.ts, org.service.ts,
│   │   │       org.types.ts
│   │   ├── osint/   # 2. watch public records, passively
│   │   │   ├── index.ts, osint.types.ts
│   │   │   ├── dns/
│   │   │   │   └── dns.controller.ts, dns.describe.ts, dns.monitor.ts, dns.providers.ts,
│   │   │   │       dns.repository.ts, dns.routes.ts, dns.service.ts, dns.types.ts
│   │   │   ├── ssl/
│   │   │   │   └── ssl.certmonitor.ts, ssl.controller.ts, ssl.repository.ts, ssl.routes.ts,
│   │   │   │       ssl.service.ts, ssl.types.ts
│   │   │   ├── subdomains/
│   │   │   │   └── subdomain.certstream.ts, subdomain.controller.ts, subdomain.hosts.ts,
│   │   │   │       subdomain.repository.ts, subdomain.routes.ts, subdomain.service.ts,
│   │   │   │       subdomain.types.ts
│   │   │   ├── techstack/
│   │   │   │   └── techstack.builtwith.ts, techstack.controller.ts, techstack.fingerprint.ts,
│   │   │   │       techstack.repository.ts, techstack.routes.ts, techstack.service.ts,
│   │   │   │       techstack.types.ts
│   │   │   ├── wayback/
│   │   │   │   └── wayback.archive.ts, wayback.controller.ts, wayback.differ.ts,
│   │   │   │       wayback.repository.ts, wayback.routes.ts, wayback.service.ts, wayback.types.ts
│   │   │   └── whois/
│   │   │       └── whois.changes.ts, whois.controller.ts, whois.lookup.ts, whois.repository.ts,
│   │   │           whois.routes.ts, whois.service.ts, whois.types.ts
│   │   ├── search/   # competitors, changes and subdomains
│   │   │   └── index.ts, search.controller.ts, search.repository.ts, search.routes.ts,
│   │   │       search.service.ts, search.types.ts
│   │   ├── signal-monitor/   # 1. watch what they publish
│   │   │   ├── index.ts
│   │   │   ├── change-log/   # the shared evidence log
│   │   │   │   └── changelog.controller.ts, changelog.repository.ts, changelog.routes.ts,
│   │   │   │       changelog.service.ts, changelog.types.ts
│   │   │   ├── company/
│   │   │   │   └── company.classifier.ts, company.controller.ts, company.press.ts,
│   │   │   │       company.repository.ts, company.routes.ts, company.service.ts, company.types.ts
│   │   │   ├── jobs/
│   │   │   │   └── job.boards.ts, job.classifier.ts, job.controller.ts, job.repository.ts,
│   │   │   │       job.routes.ts, job.scraper.ts, job.service.ts, job.trends.ts, job.types.ts
│   │   │   ├── reviews/
│   │   │   │   └── review.controller.ts, review.repository.ts, review.routes.ts, review.scraper.ts,
│   │   │   │       review.sentiment.ts, review.service.ts, review.types.ts
│   │   │   ├── social/
│   │   │   │   └── social.controller.ts, social.narrative.ts, social.repository.ts,
│   │   │   │       social.routes.ts, social.scraper.ts, social.service.ts, social.types.ts
│   │   │   └── website/
│   │   │       └── website.blog.ts, website.controller.ts, website.differ.ts, website.noise.ts,
│   │   │           website.pricing.ts, website.repository.ts, website.routes.ts,
│   │   │           website.scraper.ts, website.service.ts, website.types.ts
│   │   └── users/   # login, Google sign-in, sessions, account
│   │       └── auth.controller.ts, auth.routes.ts, auth.service.ts, index.ts, jwt.strategy.ts,
│   │           user.repository.ts, user.types.ts
│   ├── scripts/   # queue status and scraper check
│   │   └── queue-status.ts, scraper-check.ts
│   ├── shared/
│   │   ├── constants/
│   │   │   └── departments.ts, osintSources.ts, pageNoise.ts, planLimits.ts, scanIntervals.ts,
│   │   │       signalTypes.ts, themes.ts, threatLevels.ts
│   │   ├── database/
│   │   │   ├── index.ts
│   │   │   └── seed/   # demo data
│   │   │       └── data.ts, index.ts
│   │   ├── middlewares/
│   │   │   └── auth.middleware.ts, error.middleware.ts, rate-limit.middleware.ts,
│   │   │       request-log.middleware.ts, tenant.middleware.ts, validate.middleware.ts
│   │   ├── utils/
│   │   │   └── appError.ts, asyncHandler.ts, auth.ts, cookies.ts, date.ts, diff.ts,
│   │   │       domainParser.ts, email.ts, health.ts, log-context.ts, logger.ts, password.ts,
│   │   │       profiles.ts, query.ts, sanitize.ts, semaphore.ts, siteLinks.ts, textSearch.ts,
│   │   │       token.ts, userAgentRotator.ts
│   │   └── validators/
│   │       └── alert.validator.ts, competitor.validator.ts, organization.validator.ts,
│   │           user.validator.ts
│   └── types/
│       └── express.d.ts, global.d.ts
└── test/   # test suite, run with npm test
    ├── account.test.ts, alerts.test.ts, auth.test.ts, certificates.test.ts, competitors.test.ts,
    │   diff.test.ts, digest.test.ts, domain-parser.test.ts, hardening.test.ts, helpers.ts,
    │   history.test.ts, job-classifier.test.ts, jobs.test.ts, osint.test.ts, passive-osint.test.ts,
    │   reviews.test.ts, run.mjs, scans.test.ts, scraper.test.ts, search.test.ts,
    │   social-company.test.ts, tenant-isolation.test.ts, threat-score.test.ts,
    │   website-differ.test.ts, website-scan.test.ts
    ├── fixtures/
    │   └── certificates.json, histories.ts
    └── live/   # checks digests against the real model
        └── digests.ts
```


to start redis through docker: 
- docker start scoutveil-redis
- docker ps 


SET UP LATER (keys go in server/.env unless it says otherwise, restart the server after adding one)

1. Resend: password resets, alerts and weekly digests by email
   Without it: emails are only logged, nobody receives them. Needed before real users sign up.
- Create a separate API key for ScoutVeil in the Resend dashboard ("Sending access" only)
- RESEND_API_KEY=re_...
- EMAIL_FROM="ScoutVeil <onboarding@resend.dev>"
- The SMTP_* lines in .env are not used by ScoutVeil
- onboarding@resend.dev only delivers to the Resend account's own address. For real users,
  verify a domain you own in Resend and send from it (scoutveil.vercel.app can't be used)

2. X: competitors' posts
   Without it: X is skipped. Bluesky works without a key.
- Sign in at https://console.x.com, click New App, copy the Bearer Token (shown only once)
- Buy a little credit, set a Spending limit (e.g. $5), leave auto-recharge off
- X_BEARER_TOKEN=...
- Cost (checked Dec 2026): $0.005 per post, $0.01 per account lookup. About $0.16 per
  competitor for the first read, then only new posts
- Each competitor needs its X address under "Public pages"
- Prices: https://docs.x.com/x-api/getting-started/pricing

3. Trustpilot: customer reviews
   Without it: Trustpilot is skipped.
- Needs the Data Solutions API. A normal Trustpilot business plan is a different product
- Join the waitlist: https://developers.trustpilot.com/data-solutions-get-started
- Ask for "latest reviews for a business" and the price (none is published)
- TRUSTPILOT_API_KEY=...

4. Payments: selling the paid plan
   Without it: the Billing page shows the plan and usage, and says Paid isn't on sale yet.
- Decide the price, and pick a payment provider that pays out in your country
- Then to build: checkout, a webhook that switches Organization.plan, cancelling, invoices
- Until then a plan can only be changed in the database (organizations.plan = 'PAID')

5. Sentry: being told about errors
   Without it: errors are only in the server log, and errors in people's browsers are lost.
- Create two projects at https://sentry.io, one "Express" and one "React"
- SENTRY_DSN=... in server/.env, VITE_SENTRY_DSN=... in client/.env
- Nothing about the user, the page address or the request is sent

None of these keys has been tried for real yet. After adding one, check the server
log, and the Social or Reviews tab in Signal Monitor for X and Trustpilot.
