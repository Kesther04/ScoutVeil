import { createContext } from "react";
import type {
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

export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  /** True until the first session check finishes. */
  isLoading: boolean;
  /** Why the session just ended, to show on the login page. */
  notice: string | null;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  continueWithGoogle: (payload: GoogleAuthPayload) => Promise<void>;
  completeProfile: (payload: CompleteProfilePayload) => Promise<void>;
  forgotPassword: (payload: ForgotPasswordPayload) => Promise<string>;
  resetPassword: (payload: ResetPasswordPayload) => Promise<string>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  /** Signs out every other device too. */
  changePassword: (payload: ChangePasswordPayload) => Promise<void>;
  logoutOthers: () => Promise<void>;
  deleteAccount: (payload: DeleteAccountPayload) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
