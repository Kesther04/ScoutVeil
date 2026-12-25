import type { ReactElement } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import Loader from "../../../shared/components/Loader";
import { useAuth } from "../hooks/useAuth";

/** Renders its child routes only for a signed-in user with a finished
 *  profile. Nothing below it mounts, or calls the API, until that's known. */
export default function ProtectedRoute(): ReactElement {
  const { user, isLoading, notice } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B0D14] flex items-center justify-center">
        <Loader label="Checking your session" />
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/auth/login"
        replace
        state={notice ? { notice } : { from: location.pathname + location.search }}
      />
    );
  }

  if (user.profileIncomplete) return <Navigate to="/auth/complete-profile" replace />;

  return <Outlet />;
}
