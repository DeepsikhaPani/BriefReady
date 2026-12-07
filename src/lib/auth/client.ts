"use client";

import { createAuthClient } from "better-auth/react";
import { AUTH_BASE_PATH } from "./constants";

/** Better Auth's browser client. Same origin, so no base URL is needed. */
export const authClient = createAuthClient({ basePath: AUTH_BASE_PATH });

/** Turns Better Auth's error into a sentence for the form. */
/** Plain-language text for the `?error=` code Better Auth adds when a Google sign-in fails. */
export function oauthErrorMessage(code: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case "account_not_linked":
      return "An account with this email already exists and Google couldn't confirm the address. Sign in with your email and password instead.";
    case "access_denied":
      return "Google sign-in was cancelled.";
    case "email_not_verified":
    case "email_not_found":
      return "Google didn't share a confirmed email address for this account, so we can't sign you in with it.";
    case "state_not_found":
    case "state_mismatch":
    case "please_restart_the_process":
      return "The sign-in took too long or was opened in another tab. Try Continue with Google again.";
    default:
      return "Google sign-in didn't work. Try again, or sign in with your email and password.";
  }
}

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
