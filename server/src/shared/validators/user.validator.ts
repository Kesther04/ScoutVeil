import { z } from "zod";

const password = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password is too long."); // bcrypt's hard limit

export const registerSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required.").max(120),
  companyName: z.string().trim().min(1, "Company name is required.").max(160),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  rememberMe: z.boolean().default(false),
});

export const googleAuthSchema = z.object({
  credential: z.string().min(1, "Missing Google credential."),
});

export const completeProfileSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required.").max(160),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Missing reset token."),
  password,
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required.").max(120, "That name is too long."),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: password,
  })
  .refine(({ currentPassword, newPassword }) => currentPassword !== newPassword, {
    path: ["newPassword"],
    message: "Choose a password you aren't using now.",
  });

/** Someone who signs in with Google has no password, so they type their email. */
export const deleteAccountSchema = z.object({
  confirmation: z.string().min(1, "Fill this in to confirm."),
});
