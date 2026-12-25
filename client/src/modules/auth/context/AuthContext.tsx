import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import { refreshSession } from "../../../services/client";
import {
  clearAccessToken,
  onSessionExpired,
  setAccessToken,
} from "../../../shared/constants/tokenStore";
import { authApi } from "../api";
import type {
  AuthResponse,
  ChangePasswordPayload,
  CompleteProfilePayload,
  DeleteAccountPayload,
  ForgotPasswordPayload,
  GoogleAuthPayload,
  LoginPayload,
  RegisterPayload,
  ResetPasswordPayload,
  UpdateProfilePayload,
  User,
} from "../types";
import { AuthContext, type AuthContextType } from "./authContextValue";

/** Holds who is signed in. Where to send them is decided by the routes:
 *  AuthPage redirects signed-in users into the app, and ProtectedRoute
 *  redirects signed-out ones to the login page. */
export function AuthProvider({ children }: { children: ReactNode }): ReactElement {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const navigate = useNavigate();

  const startSession = useCallback(({ user, tokens }: AuthResponse) => {
    setAccessToken(tokens.accessToken);
    setNotice(null);
    setUser(user);
  }, []);

  const login = useCallback(
    async (payload: LoginPayload) => startSession(await authApi.login(payload)),
    [startSession]
  );

  const register = useCallback(
    async (payload: RegisterPayload) => startSession(await authApi.register(payload)),
    [startSession]
  );

  const continueWithGoogle = useCallback(
    async (payload: GoogleAuthPayload) => startSession(await authApi.continueWithGoogle(payload)),
    [startSession]
  );

  const completeProfile = useCallback(async (payload: CompleteProfilePayload) => {
    const { user } = await authApi.completeProfile(payload);
    setUser(user);
  }, []);

  const forgotPassword = useCallback(async (payload: ForgotPasswordPayload) => {
    const { message } = await authApi.forgotPassword(payload);
    return message;
  }, []);

  const resetPassword = useCallback(
    async (payload: ResetPasswordPayload) => {
      const { message } = await authApi.resetPassword(payload);
      // The server signed out every session, including one in this tab.
      clearAccessToken();
      setUser(null);
      navigate("/auth/login", { replace: true, state: { notice: message } });
      return message;
    },
    [navigate]
  );

  const updateProfile = useCallback(async (payload: UpdateProfilePayload) => {
    const { user } = await authApi.updateProfile(payload);
    setUser(user);
  }, []);

  const changePassword = useCallback(
    async (payload: ChangePasswordPayload) => startSession(await authApi.changePassword(payload)),
    [startSession]
  );

  const logoutOthers = useCallback(
    async () => startSession(await authApi.logoutOthers()),
    [startSession]
  );

  const deleteAccount = useCallback(async (payload: DeleteAccountPayload) => {
    const { message } = await authApi.deleteAccount(payload);
    clearAccessToken();
    // ProtectedRoute takes it from here, and passes the notice on
    setNotice(message);
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local state regardless of the network or server outcome.
    }
    clearAccessToken();
    setUser(null);
    navigate("/auth/login", { replace: true });
  }, [navigate]);

  // After a page load the in-memory access token is gone, so ask for a new
  // one with the refresh cookie before treating the user as signed out.
  useEffect(() => {
    refreshSession()
      .then((session) => setUser(session.user))
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => onSessionExpired(() => setUser(null)), []);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      notice,
      login,
      register,
      continueWithGoogle,
      completeProfile,
      forgotPassword,
      resetPassword,
      updateProfile,
      changePassword,
      logoutOthers,
      deleteAccount,
      logout,
    }),
    [
      user,
      isLoading,
      notice,
      login,
      register,
      continueWithGoogle,
      completeProfile,
      forgotPassword,
      resetPassword,
      updateProfile,
      changePassword,
      logoutOthers,
      deleteAccount,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
