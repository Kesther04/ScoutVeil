import { createContext } from "react";
import type {
  CompleteProfilePayload,
  ForgotPasswordPayload,
  GoogleAuthPayload,
  LoginPayload,
  RegisterPayload,
  ResetPasswordPayload,
  User,
} from "../types";

export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  /** True until the first session check finishes. */
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  continueWithGoogle: (payload: GoogleAuthPayload) => Promise<void>;
  completeProfile: (payload: CompleteProfilePayload) => Promise<void>;
  forgotPassword: (payload: ForgotPasswordPayload) => Promise<string>;
  resetPassword: (payload: ResetPasswordPayload) => Promise<string>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
