import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { authRouter } from "./modules/users";
import cookieParser from "cookie-parser";
import {
  alertRoutes,
  digestRoutes,
  narrativeRoutes,
  recommendationRoutes,
  threatScoreRoutes,
} from "./modules/ai-interpretation";
import { competitorRouter, dashboardRoutes } from "./modules/competitors";
import { errorMiddleware } from "./shared/middlewares/error.middleware";
import { osintRoutes } from "./modules/osint";
import { orgRoutes } from "./modules/organizations";
import { searchRoutes } from "./modules/search";
import { AppError } from "./shared/utils/appError";
import {
  companyRoutes,
  historyRoutes,
  jobRoutes,
  reviewRoutes,
  socialRoutes,
  websiteRoutes,
} from "./modules/signal-monitor";

const app = express();

app.set("trust proxy", env.TRUST_PROXY_HOPS);

// Middlewares
app.use(express.json());

app.use(cookieParser());

app.use(helmet());

const normalizeOrigin = (value: string) => value.replace(/\/+$/, "");

const allowedOrigins = Array.from(
  new Set(["http://localhost:5173", normalizeOrigin(env.FRONTEND_URL)])
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
        callback(null, true);
      } else {
        callback(new AppError("This origin is not allowed.", 403));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    preflightContinue: false,
    optionsSuccessStatus: 204,
  })
);

// Routes
app.get("/", (_, res) => {
  res.json({ message: "Welcome to the ScoutVeil AI server!" });
});

// Module routers method
app.use("/auth", authRouter);
app.use("/organizations", orgRoutes);
app.use("/competitors", competitorRouter);
app.use("/dashboard", dashboardRoutes);
app.use("/signals/website", websiteRoutes);
app.use("/signals/jobs", jobRoutes);
app.use("/signals/reviews", reviewRoutes);
app.use("/signals/social", socialRoutes);
app.use("/signals/company", companyRoutes);
app.use("/signals/history", historyRoutes);
app.use("/ai/threat-scores", threatScoreRoutes);
app.use("/ai/digests", digestRoutes);
app.use("/ai/narratives", narrativeRoutes);
app.use("/ai/recommendations", recommendationRoutes);
app.use("/ai/alerts", alertRoutes);
app.use("/osint", osintRoutes);
app.use("/search", searchRoutes);

app.use(errorMiddleware);

export default app;
