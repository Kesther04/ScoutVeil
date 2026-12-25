// src/app/router.tsx
import { createBrowserRouter } from "react-router-dom";
import Layout from "./layout";
import { AuthPage, ProtectedRoute } from "../modules/auth";
import Home from "./Home";
import ErrorPage from "./ErrorPage";
import PrivacyPage from "./legal/PrivacyPage";
import TermsPage from "./legal/TermsPage";
import DashboardShell from "./DashboardShell";
import { DashboardPage } from "../modules/dashboard";
import { CompetitorsPage, CompetitorDetailsPage } from "../modules/competitors";
import { AlertsPage, DigestPage } from "../modules/ai-interpretation";
import { OsintPage } from "../modules/osint";
import { BillingPage, SettingsPage } from "../modules/settings";
import { SignalMonitorPage, ChangeHistoryPage } from "../modules/signal-monitor";

export const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/auth/login", element: <AuthPage /> },
      { path: "/auth/register", element: <AuthPage /> },
      { path: "/auth/forgot-password", element: <AuthPage /> },
      { path: "/auth/reset-password", element: <AuthPage /> },
      { path: "/auth/complete-profile", element: <AuthPage /> },
      { path: "/terms", element: <TermsPage /> },
      { path: "/privacy", element: <PrivacyPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <DashboardShell />,
            children: [
              {
                path: "/app",
                element: <DashboardPage />,
                handle: { title: "Dashboard", subtitle: "Overview across all tracked competitors" },
              },
              {
                path: "/app/competitors",
                element: <CompetitorsPage />,
                handle: {
                  title: "Competitors",
                  subtitle: "Every domain you are currently tracking",
                },
              },
              {
                path: "/app/competitors/:competitorId",
                element: <CompetitorDetailsPage />,
                handle: { title: "Competitor details" },
              },
              {
                path: "/app/signals",
                element: <SignalMonitorPage />,
                handle: {
                  title: "Signal Monitor",
                  subtitle: "Website, hiring and public activity, in one feed",
                },
              },
              {
                path: "/app/signals/history",
                element: <ChangeHistoryPage />,
                handle: { title: "Change history", subtitle: "Full timestamped evidence log" },
              },
              {
                path: "/app/osint",
                element: <OsintPage />,
                handle: { title: "OSINT", subtitle: "What public records say about competitors" },
              },
              {
                path: "/app/digest",
                element: <DigestPage />,
                handle: { title: "AI Digest", subtitle: "Each week, explained in plain language" },
              },
              {
                path: "/app/alerts",
                element: <AlertsPage />,
                handle: {
                  title: "Alerts",
                  subtitle: "Important changes and what to do about them",
                },
              },
              {
                path: "/app/settings",
                element: <SettingsPage />,
                handle: { title: "Settings", subtitle: "Your account and organization" },
              },
              {
                path: "/app/billing",
                element: <BillingPage />,
                handle: { title: "Billing", subtitle: "Your plan and what it includes" },
              },
            ],
          },
        ],
      },
    ],
  },
]);
