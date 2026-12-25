import { useEffect } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";
import { Compass, TriangleAlert } from "lucide-react";
import Logo from "../shared/components/Logo";
import { reportError } from "../services/monitoring";

const PRIMARY =
  "inline-flex items-center justify-center rounded-lg bg-[#E8A64A] px-5 py-2.5 text-sm font-medium text-[#0B0D14] transition-colors hover:bg-[#F0B96B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8A64A]";
const SECONDARY =
  "inline-flex items-center justify-center rounded-lg border border-white/10 px-5 py-2.5 text-sm text-[#E4E2ED] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8A64A]";

/** Shown in place of the whole app when an address doesn't exist, or when a
 *  page breaks while it is being drawn. */
export default function ErrorPage() {
  const error = useRouteError();
  const isMissing = isRouteErrorResponse(error) && error.status === 404;

  useEffect(() => {
    if (!isMissing) reportError(error);
  }, [error, isMissing]);

  const Icon = isMissing ? Compass : TriangleAlert;
  return (
    <main className="flex min-h-screen flex-col bg-[#0B0D14] px-6 antialiased">
      <header className="flex h-18 items-center">
        <Logo />
      </header>
      <div className="flex flex-1 items-center justify-center pb-24">
        <div className="w-full max-w-md text-center">
          <Icon className="mx-auto mb-5 h-8 w-8 text-[#E8A64A]" aria-hidden="true" />
          <h1 className="mb-3 text-2xl font-medium text-[#E4E2ED]">
            {isMissing ? "This page doesn't exist" : "This page stopped working"}
          </h1>
          <p className="mb-8 text-sm leading-relaxed text-[#94A3B8]">
            {isMissing
              ? "The address may be mistyped, or the page may have moved."
              : "Something went wrong on our side. Your data is safe. Reloading usually fixes it."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {isMissing ? (
              <Link to="/app" className={PRIMARY}>
                Go to dashboard
              </Link>
            ) : (
              <button type="button" onClick={() => window.location.reload()} className={PRIMARY}>
                Reload the page
              </button>
            )}
            {/* A full load, because a broken app may not manage to navigate */}
            <a href="/" className={SECONDARY}>
              Home page
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
