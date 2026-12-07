"use client";

import { createAuthClient } from "better-auth/react";
import { AUTH_BASE_PATH } from "./constants";

/** Better Auth's browser client. Same origin, so no base URL is needed. */
export const authClient = createAuthClient({ basePath: AUTH_BASE_PATH });

/** Turns Better Auth's error into a sentence for the form. */
export function authErrorMessage(error: { message?: string; code?: string; status?: number } | null | undefined): string {
  if (!error) return "Something went wrong. Try again.";
  if (error.status === 429) return "Too many attempts. Wait a minute and try again.";
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
      return "Email or password is incorrect.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "We couldn't create an account with that email. If you already have one, sign in or reset your password.";
    case "EMAIL_NOT_VERIFIED":
      return "Confirm your email first: open the link we sent you, then sign in.";
    case "PASSWORD_TOO_SHORT":
      return "Use at least 10 characters for the password.";
    case "PASSWORD_TOO_LONG":
      return "Use at most 128 characters for the password.";
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
  }
  if (error.status === 404) return "Accounts aren't enabled on this server.";
  return error.message || "Something went wrong. Try again.";
}
