import { useContext } from "react";
import { ApiError } from "../../../services/http";
import { AuthContext, type AuthContextType } from "../context/authContextValue";

export { getErrorMessage } from "../../../services/http";

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }

  return context;
}

export function getFieldError(err: unknown, field: string): string | undefined {
  return err instanceof ApiError ? err.fieldErrors[field] : undefined;
}
