import "dotenv/config";
import { z } from "zod";

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(5000),
    /** Reverse proxies in front of the app. Rate limits key on the client IP,
     *  which is only correct when this matches the deployment. */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).optional(),
    FRONTEND_URL: z.string().default("https://scoutveil.vercel.app"),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    REDIS_URL: optionalString,

    GOOGLE_CLIENT_ID: z.string().min(1, "GOOGLE_CLIENT_ID is required"),
    JWT_ACCESS_SECRET: z.string().min(28, "JWT_ACCESS_SECRET must be at least 28 characters"),
    JWT_REFRESH_SECRET: z.string().min(28, "JWT_REFRESH_SECRET must be at least 28 characters"),
    COOKIE_SECURE: z.stringbool().default(false),

    /** Minutes. */
    ACCESS_TOKEN_TTL: z.coerce.number().positive().default(15),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().positive().default(7),
    REFRESH_TOKEN_TTL_DAYS_REMEMBER_ME: z.coerce.number().positive().default(30),
    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().positive().default(15),

    RESEND_API_KEY: optionalString,
    EMAIL_FROM: z.string().default("ScoutVeil <onboarding@resend.dev>"),

    GROQ_API_KEY: optionalString,
    /** Must support strict structured outputs. */
    GROQ_MODEL: z.string().trim().min(1).default("openai/gpt-oss-20b"),
    BUILTWITH_API_KEY: optionalString,
    TRUSTPILOT_API_KEY: optionalString,
    X_BEARER_TOKEN: optionalString,

    /** The least serious level that is logged. "debug" adds every request. */
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    /** Sends errors to Sentry. Without it they are only logged. */
    SENTRY_DSN: optionalString,

    /** Run queue workers inside the API process. Set to false when a separate
     *  `npm run worker` process handles them. */
    RUN_WORKERS: z.stringbool().default(true),

    /** Comma separated, e.g. http://user:pass@host:8000,http://host2:8000 */
    SCRAPER_PROXIES: optionalString,
    SCRAPER_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(2),
    /** Single-process Chromium for small containers. */
    SCRAPER_LOW_MEMORY: z.stringbool().default(true),
    /** Local testing only: lets the scraper open localhost / private IPs. */
    SCRAPER_ALLOW_PRIVATE_HOSTS: z.stringbool().default(false),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV !== "production") return;
    if (!value.REDIS_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["REDIS_URL"],
        message: "REDIS_URL is required in production",
      });
    }
    if (value.SCRAPER_ALLOW_PRIVATE_HOSTS) {
      ctx.addIssue({
        code: "custom",
        path: ["SCRAPER_ALLOW_PRIVATE_HOSTS"],
        message: "must not be enabled in production",
      });
    }
  })
  .transform((value) => ({
    ...value,
    REDIS_URL: value.REDIS_URL ?? "redis://localhost:6379",
    TRUST_PROXY_HOPS: value.TRUST_PROXY_HOPS ?? (value.NODE_ENV === "production" ? 1 : 0),
  }));

function loadEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error("❌  Invalid environment variables:");
    result.error.issues.forEach((issue) => {
      console.error(`   ${issue.path.join(".")}: ${issue.message}`);
    });
    process.exit(1);
  }
  return result.data;
}

export const env = loadEnv();
