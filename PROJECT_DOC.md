Product Name: ScoutVeil
Product Category: Competitive Intelligence SaaS Platform

FRONTEND STRUCTURE 
```client/
└── src/
    │
    ├── app/
    │   ├── App.tsx
    │   ├── main.tsx
    │   ├── router.tsx
    |   ├── FallBack.tsx
    |   ├── DashboardShell.tsx
    |   ├── Home.tsx
    |   ├── ErrorPage.tsx
    |   ├── legal/                                # terms and privacy policy
    │   └── layout.tsx
    |   
    │
    ├── modules/
    │
    │   ├── auth/
    │   │   ├── components/
    │   │   │   ├── AuthMisc.tsx
    │   │   │   ├── AuthShell.tsx
    │   │   │   ├── CompleteProfileFomr.tsx
    │   │   │   ├── ForgotPasswordForm.tsx
    │   │   │   ├── FormField.tsx
    │   │   │   ├── GoogleButton.tsx
    │   │   │   ├── ResetPasswordForm.tsx
    │   │   │   ├── LoginForm.tsx
    │   │   │   └── RegisterForm.tsx
    │   │   ├── pages/
    │   │   │   └── AuthPage.tsx
    │   │   ├── hooks/
    │   │   │   └── useAuth.ts
    │   │   ├── context/
    │   │   │   └── AuthContext.tsx
    │   │   ├── api.ts
    │   │   ├── types.ts
    │   │   └── index.ts
    │   │
    │   ├── competitors/                          # Supporting domain - competitor CRUD
    │   │   ├── components/
    │   │   │   ├── CompetitorForm.tsx             # add by domain/company name
    │   │   │   ├── CompetitorList.tsx
    │   │   │   ├── CompetitorCard.tsx
    │   │   │   └── CompetitorDetailsHeader.tsx
    │   │   ├── pages/
    │   │   │   ├── CompetitorsPage.tsx
    │   │   │   └── CompetitorDetailsPage.tsx
    │   │   ├── hooks/
    │   │   │   ├── useAddCompetitor.ts            # opens the shell's dialog
    │   │   │   └── useCompetitors.ts
    │   │   ├── api.ts
    │   │   ├── types.ts
    │   │   └── index.ts
    │   │
    │   ├── signal-monitor/                       # Core Feature 1: Signal Monitor
    │   │   ├── components/
    │   │   │   ├── website/
    │   │   │   │   ├── WebsiteDiffViewer.tsx      # homepage/pricing/blog diff
    │   │   │   │   ├── WebsiteChangeCard.tsx
    │   │   │   │   └── PricingPageSnapshot.tsx
    │   │   │   ├── jobs/
    │   │   │   │   ├── JobPostingList.tsx
    │   │   │   │   ├── JobPostingCard.tsx
    │   │   │   │   └── DepartmentBreakdownChart.tsx   # roadmap intent by dept
    │   │   │   ├── reviews/
    │   │   │   │   ├── ReviewSentimentCard.tsx
    │   │   │   │   ├── ReviewTrendChart.tsx
    │   │   │   │   └── ReviewSourceBadge.tsx      # G2 / Capterra / Trustpilot
    │   │   │   ├── social/
    │   │   │   │   ├── SocialSignalFeed.tsx       # LinkedIn/X activity
    │   │   │   │   └── NarrativeShiftAlert.tsx
    │   │   │   ├── company/
    │   │   │   │   ├── ShareOfVoiceChart.tsx
    │   │   │   │   ├── FundingUpdateCard.tsx      # funding, acquisitions
    │   │   │   │   ├── ExecutiveChangeCard.tsx    # hires/departures
    │   │   │   │   └── PressMentionList.tsx
    │   │   │   └── ChangeHistoryTimeline.tsx      # full timestamped evidence log
    │   │   ├── pages/
    │   │   │   ├── SignalMonitorPage.tsx
    │   │   │   └── ChangeHistoryPage.tsx
    │   │   ├── hooks/
    │   │   │   ├── useWebsiteChanges.ts
    │   │   │   ├── useJobPostings.ts
    │   │   │   ├── useReviewSentiment.ts
    │   │   │   ├── useSocialSignals.ts
    │   │   │   └── useCompanySignals.ts
    │   │   ├── api.ts
    │   │   ├── types.ts
    │   │   └── index.ts
    │   │
    │   ├── osint/                                # Core Feature 2: OSINT Intelligence Layer
    │   │   ├── components/
    │   │   │   ├── SubdomainDiscoveryList.tsx     # cert transparency results
    │   │   │   ├── DNSChangeLog.tsx
    │   │   │   ├── TechStackFingerprint.tsx       # BuiltWith integration
    │   │   │   ├── WhoisHistoryCard.tsx
    │   │   │   ├── WaybackDiffViewer.tsx
    │   │   │   ├── SSLCertTimeline.tsx
    │   │   │   └── OsintEvidenceBadge.tsx         # "passive recon, public source"
    │   │   ├── pages/
    │   │   │   └── OsintPage.tsx
    │   │   ├── hooks/
    │   │   │   ├── useSubdomains.ts
    │   │   │   ├── useDNSMonitor.ts
    │   │   │   ├── useTechFingerprint.ts
    │   │   │   ├── useWhoisHistory.ts
    │   │   │   ├── useWaybackDiff.ts
    │   │   │   └── useSSLMonitor.ts
    │   │   ├── api.ts
    │   │   ├── types.ts
    │   │   └── index.ts
    │   │
    │   ├── ai-interpretation/                    # Core Feature 3: AI Interpretation Engine
    │   │   ├── components/
    │   │   │   ├── WeeklyDigestCard.tsx
    │   │   │   ├── ThreatScoreBadge.tsx           # Low / Medium / High
    │   │   │   ├── ThreatScoreBreakdown.tsx       # velocity/category/recency
    │   │   │   ├── CitedSignals.tsx               # signals behind a statement
    │   │   │   ├── NarrativeSummary.tsx           # multi-signal narrative connection
    │   │   │   ├── ActionRecommendationCard.tsx
    │   │   │   ├── AlertRow.tsx
    │   │   │   ├── SignalOrigin.tsx
    │   │   │   ├── RealTimeAlertToast.tsx
    │   │   │   └── AlertPreferencesForm.tsx
    │   │   ├── pages/
    │   │   │   ├── DigestPage.tsx
    │   │   │   └── AlertsPage.tsx
    │   │   ├── hooks/
    │   │   │   ├── useWeeklyDigest.ts
    │   │   │   ├── useNarratives.ts
    │   │   │   ├── useThreatScore.ts
    │   │   │   ├── useRealTimeAlerts.ts
    │   │   │   ├── useAlerts.ts
    │   │   │   └── useRecommendations.ts
    │   │   ├── api.ts
    │   │   ├── types.ts
    │   │   └── index.ts
    │   │
    │   ├── settings/                             # Settings and Billing pages
    │   │   ├── components/
    │   │   │   ├── ProfileForm.tsx
    │   │   │   ├── OrganizationForm.tsx
    │   │   │   ├── PasswordForm.tsx
    │   │   │   ├── OtherDevices.tsx
    │   │   │   ├── DeleteAccount.tsx
    │   │   │   ├── SettingsSection.tsx
    │   │   │   └── SaveRow.tsx
    │   │   ├── pages/
    │   │   │   ├── SettingsPage.tsx
    │   │   │   └── BillingPage.tsx
    │   │   ├── hooks/
    │   │   │   └── useSave.ts
    │   │   ├── types.ts
    │   │   ├── api.ts
    │   │   └── index.ts
    │   │
    │   ├── search/                               # Search box in the top bar
    │   │   ├── components/
    │   │   │   └── GlobalSearch.tsx
    │   │   ├── hooks/
    │   │   │   └── useSearch.ts
    │   │   ├── types.ts
    │   │   ├── api.ts
    │   │   └── index.ts
    │   │
    │   ├── dashboard/                            # Top-level overview
    │   │   ├── components/
    │   │   │   ├── CompetitorOverviewGrid.tsx
    │   │   │   ├── TopThreatCard.tsx
    │   │   │   ├── FirstRun.tsx                   # before the first competitor is added
    │   │   │   ├── FirstChecks.tsx                # before the first change is found
    │   │   │   ├── StatCard.tsx
    │   │   │   └── RecentActivityFeed.tsx
    │   │   ├── pages/
    │   │   │   └── DashboardPage.tsx
    │   │   ├── hooks/
    │   │   │   └── useDashboardSummary.ts
    │   │   ├── api.ts
    │   │   ├── types.ts
    │   │   └── index.ts
    │
    ├── shared/
    │   ├── components/
    │   │   ├── Button.tsx
    │   │   ├── Modal.tsx
    │   │   ├── Input.tsx
    │   │   ├── Table.tsx
    │   │   ├── Loader.tsx
    │   │   ├── Badge.tsx
    │   │   ├── DiffText.tsx                      # shared diff-highlighting primitive
    │   │   └── EmptyState.tsx
    │   ├── hooks/
    │   │   ├── useDebounce.ts
    │   │   └── useOrganization.ts
    │   ├── utils/
    │   │   ├── formatDate.ts
    │   │   ├── formatDomain.ts
    │   │   └── diff.ts
    │   └── constants/
    │       ├── threatLevels.ts
    │       ├── signalTypes.ts
    │       ├── tokenStore.ts
    │       └── osintSources.ts
    │
    ├── services/
    │   ├── client.ts
    │   └── http.ts
    │
    ├── styles/
    │   └── index.css
    │
    └── types/
        └── global.d.ts
```


BACKEND STRUCTURE
```server/
└── prisma/
    │   ├── schema.prisma
    │   ├── migrations/
    │   └── seed.ts
    |
    |
    |
    ├── prisma.config.ts 
    |
└── src/
    │
    ├── server.ts                                # bootstrap only (listen)
    ├── worker.ts                                # queue workers without the API
    ├── app.ts                                   # express setup
    |
    ├── modules/
    │
    │   ├── competitors/                          # Supporting domain
    │   │   ├── competitor.controller.ts
    │   │   ├── competitor.service.ts
    │   │   ├── competitor.routes.ts
    │   │   ├── competitor.repository.ts
    │   │   └── competitor.types.ts
    │   │
    │   ├── signal-monitor/                       # Core Feature 1: Signal Monitor
    │   │   ├── website/
    │   │   │   ├── website.controller.ts
    │   │   │   ├── website.service.ts
    │   │   │   ├── website.scraper.ts             # Playwright scrape logic
    │   │   │   ├── website.differ.ts               # diffing homepage/pricing/blog
    │   │   │   ├── website.routes.ts
    │   │   │   ├── website.repository.ts
    │   │   │   └── website.types.ts
    │   │   │
    │   │   ├── jobs/
    │   │   │   ├── job.controller.ts
    │   │   │   ├── job.service.ts
    │   │   │   ├── job.scraper.ts                  # LinkedIn/job board scraping
    │   │   │   ├── job.classifier.ts                # department categorization
    │   │   │   ├── job.routes.ts
    │   │   │   ├── job.repository.ts
    │   │   │   └── job.types.ts
    │   │   │
    │   │   ├── reviews/
    │   │   │   ├── review.controller.ts
    │   │   │   ├── review.service.ts
    │   │   │   ├── review.scraper.ts                # G2/Capterra/Trustpilot
    │   │   │   ├── review.sentiment.ts               # sentiment analysis
    │   │   │   ├── review.routes.ts
    │   │   │   ├── review.repository.ts
    │   │   │   └── review.types.ts
    │   │   │
    │   │   ├── social/
    │   │   │   ├── social.controller.ts
    │   │   │   ├── social.service.ts
    │   │   │   ├── social.scraper.ts                 # Bluesky and X activity
    │   │   │   ├── social.narrative.ts                # narrative-shift detection
    │   │   │   ├── social.routes.ts
    │   │   │   ├── social.repository.ts
    │   │   │   └── social.types.ts
    │   │   │
    │   │   ├── company/
    │   │   │   ├── company.controller.ts
    │   │   │   ├── company.service.ts
    │   │   │   ├── company.classifier.ts              # funding, leadership or press
    │   │   │   ├── company.press.ts                   # newsrooms and news coverage
    │   │   │   ├── company.routes.ts
    │   │   │   ├── company.repository.ts
    │   │   │   └── company.types.ts
    │   │   │
    │   │   ├── change-log/
    │   │   │   ├── changelog.controller.ts
    │   │   │   ├── changelog.service.ts               # unified evidence log
    │   │   │   ├── changelog.routes.ts
    │   │   │   ├── changelog.repository.ts
    │   │   │   └── changelog.types.ts
    │   │   │
    │   │   └── index.ts
    │   │
    │   ├── osint/                                     # Core Feature 2: OSINT Intelligence Layer
    │   │   ├── subdomains/
    │   │   │   ├── subdomain.controller.ts
    │   │   │   ├── subdomain.service.ts
    │   │   │   ├── subdomain.certstream.ts             # cert transparency logs
    │   │   │   ├── subdomain.routes.ts
    │   │   │   ├── subdomain.repository.ts
    │   │   │   └── subdomain.types.ts
    │   │   │
    │   │   ├── dns/
    │   │   │   ├── dns.controller.ts
    │   │   │   ├── dns.service.ts
    │   │   │   ├── dns.monitor.ts                       # nameserver/record diffing
    │   │   │   ├── dns.routes.ts
    │   │   │   ├── dns.repository.ts
    │   │   │   └── dns.types.ts
    │   │   │
    │   │   ├── techstack/
    │   │   │   ├── techstack.controller.ts
    │   │   │   ├── techstack.service.ts
    │   │   │   ├── techstack.builtwith.ts                # BuiltWith integration
    │   │   │   ├── techstack.routes.ts
    │   │   │   ├── techstack.repository.ts
    │   │   │   └── techstack.types.ts
    │   │   │
    │   │   ├── whois/
    │   │   │   ├── whois.controller.ts
    │   │   │   ├── whois.service.ts
    │   │   │   ├── whois.lookup.ts
    │   │   │   ├── whois.routes.ts
    │   │   │   ├── whois.repository.ts
    │   │   │   └── whois.types.ts
    │   │   │
    │   │   ├── wayback/
    │   │   │   ├── wayback.controller.ts
    │   │   │   ├── wayback.service.ts
    │   │   │   ├── wayback.differ.ts                     # historical snapshot diffing
    │   │   │   ├── wayback.routes.ts
    │   │   │   ├── wayback.repository.ts
    │   │   │   └── wayback.types.ts
    │   │   │
    │   │   ├── ssl/
    │   │   │   ├── ssl.controller.ts
    │   │   │   ├── ssl.service.ts
    │   │   │   ├── ssl.certmonitor.ts                     # SSL cert transparency
    │   │   │   ├── ssl.routes.ts
    │   │   │   ├── ssl.repository.ts
    │   │   │   └── ssl.types.ts
    │   │   │
    │   │   └── index.ts
    │   │
    │   ├── ai-interpretation/                             # Core Feature 3: AI Interpretation Engine
    │   │   ├── evidence.ts                                 # checks claims against the signals they cite
    │   │   ├── default-actions.ts                          # suggestions without a language model
    │   │   ├── ask-with-checks.ts                          # sends bad model answers back
    │   │   ├── digest/
    │   │   │   ├── digest.controller.ts
    │   │   │   ├── digest.service.ts
    │   │   │   ├── digest.ai.ts                            # LLM digest generation
    │   │   │   ├── digest.prompt.ts
    │   │   │   ├── digest.parser.ts                        # structured output validation
    │   │   │   ├── digest.rules.ts                         # digest without a language model
    │   │   │   ├── digest.email.ts
    │   │   │   ├── digest.routes.ts
    │   │   │   ├── digest.repository.ts
    │   │   │   └── digest.types.ts
    │   │   │
    │   │   ├── threat-score/
    │   │   │   ├── threatscore.controller.ts
    │   │   │   ├── threatscore.calculator.ts          # signals in, score and reasoning out
    │   │   │   ├── threatscore.service.ts                  # velocity/category/recency scoring
    │   │   │   ├── threatscore.routes.ts
    │   │   │   ├── threatscore.repository.ts
    │   │   │   └── threatscore.types.ts
    │   │   │
    │   │   ├── narrative/
    │   │   │   ├── narrative.controller.ts
    │   │   │   ├── narrative.service.ts                    # multi-signal connection logic
    │   │   │   ├── narrative.ai.ts
    │   │   │   ├── narrative.routes.ts
    │   │   │   ├── narrative.repository.ts
    │   │   │   └── narrative.types.ts
    │   │   │
    │   │   ├── recommendations/
    │   │   │   ├── recommendation.controller.ts
    │   │   │   ├── recommendation.service.ts               # AI action suggestions
    │   │   │   ├── recommendation.ai.ts
    │   │   │   ├── recommendation.routes.ts
    │   │   │   ├── recommendation.repository.ts
    │   │   │   └── recommendation.types.ts
    │   │   │
    │   │   ├── alerts/
    │   │   │   ├── alert.controller.ts
    │   │   │   ├── alert.service.ts                        # who is told about what
    │   │   │   ├── alert.dispatcher.ts                      # one email per person and competitor
    │   │   │   ├── alert.routes.ts
    │   │   │   ├── alert.repository.ts
    │   │   │   └── alert.types.ts
    │   │   │
    │   │   └── index.ts
    │   │
    │   ├── search/                                         # One search over competitors, changes, subdomains
    │   │   ├── search.controller.ts
    │   │   ├── search.service.ts
    │   │   ├── search.repository.ts
    │   │   ├── search.routes.ts
    │   │   ├── search.types.ts
    │   │   └── index.ts
    │   │
    │   ├── users/                                          # Auth + Accounts
    │   │   ├── auth.controller.ts
    │   │   ├── auth.service.ts
    │   │   ├── auth.routes.ts
    │   │   ├── user.repository.ts
    │   │   ├── user.types.ts
    |   |   ├── index.ts
    │   │   └── jwt.strategy.ts
    │   │
    │   └── organizations/                                  # Multi-tenant SaaS
    │       ├── org.controller.ts
    │       ├── org.service.ts
    │       ├── org.routes.ts
    │       ├── org.repository.ts
    │       └── org.types.ts
    │
    ├── shared/
    │   ├── middlewares/
    │   │   ├── auth.middleware.ts
    │   │   ├── error.middleware.ts
    │   │   ├── request-log.middleware.ts                   # request IDs, one line per request
    │   │   ├── validate.middleware.ts
    │   │   ├── rate-limit.middleware.ts
    │   │   └── tenant.middleware.ts
    │   │
    │   ├── utils/
    │   │   ├── logger.ts                                   # JSON in production, hides secrets
    │   │   ├── log-context.ts                              # request and job fields on every line
    │   │   ├── sanitize.ts                                 # removes hidden characters from input
    │   │   ├── health.ts                                   # GET /health
    │   │   ├── date.ts
    │   │   ├── diff.ts                                     # shared text-diff utility
    │   │   ├── domainParser.ts
    │   │   ├── profiles.ts                                   # competitors' pages on other sites
    │   │   ├── appError.ts
    │   │   ├── asyncHandler.ts
    │   │   ├── cookies.ts
    │   │   ├── email.ts
    │   │   ├── password.ts
    │   │   ├── token.ts
    │   │   ├── userAgentRotator.ts                          # scraper resilience
    │   │   └── sanitize.ts
    │   │
    │   ├── validators/
    │   │   ├── competitor.validator.ts
    │   │   ├── alert.validator.ts
    │   │   └── user.validator.ts
    │   │
    │   ├── database/
    │   │   ├── index.ts
    │   │   └── seed/
    │   │
    │   └── constants/
    │       ├── threatLevels.ts
    │       ├── signalTypes.ts
    │       ├── osintSources.ts
    │       └── scanIntervals.ts
    │
    ├── infrastructure/
    │   ├── queues/
    │   │   ├── website-scan.queue.ts
    │   │   ├── job-scan.queue.ts
    │   │   ├── review-scan.queue.ts
    │   │   ├── social-scan.queue.ts
    │   │   ├── osint-scan.queue.ts
    │   │   ├── alert.queue.ts
    │   │   └── digest.queue.ts
    │   │
    │   ├── jobs/
    │   │   ├── index.ts                                      # which scans exist
    │   │   ├── scan-runner.ts                                # runs a scan, tracks its ScanRun
    │   │   ├── scan-scheduler.job.ts                         # queues due scans, closes stuck ones
    │   │   ├── website-scan.job.ts                          # scheduled scrape+diff
    │   │   ├── job-posting-scan.job.ts
    │   │   ├── review-scan.job.ts
    │   │   ├── social-scan.job.ts
    │   │   ├── subdomain-scan.job.ts
    │   │   ├── dns-scan.job.ts
    │   │   ├── ssl-scan.job.ts
    │   │   ├── threat-score.job.ts                          # recalculates scores
    │   │   ├── alert.job.ts
    │   │   └── weekly-digest.job.ts                          # generates + sends digest
    │   │
    │   ├── scraper/
    │   │   ├── robots.ts                                     # robots.txt rules, for other people's sites
    │   │   ├── page-fetcher.ts                               # shared page loading, retries, failure reasons
    │   │   ├── domain-limiter.ts                             # per-domain rate limit
    │   │   ├── guard-proxy.ts                                # the browser's only way to the network
    │   │   └── url-guard.ts                                  # which addresses are public
    │   │
    │   ├── proxy/
    │   │   └── proxy-rotator.ts                              # for scraping reliability
    │   │
    │   ├── monitoring.ts                                     # Sentry, crash handling
    │   │
    │   └── events/
    │       ├── competitor.events.ts
    │       ├── event-channel.ts
    │       ├── subscribers.ts                                # who reacts to what
    │       ├── signal.events.ts                              # signal detected
    │       └── alert.events.ts                                # high-priority alert fired
    │
    │
    ├── config/
    │   ├── env.ts
    │   ├── database.ts
    │   ├── ai.ts
    │   ├── scraper.ts                                        # Playwright config
    │   ├── osint.ts                                          # cert transparency / BuiltWith keys
    │   ├── scheduler.ts
    │   └── storage.ts
    │
    └── types/
        ├── global.d.ts
        └── express.d.ts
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
