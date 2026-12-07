import { describe, expect, it } from "vitest";
import { gmailRedirectUri, isGmailSendEnabled, isGoogleOAuthConfigured } from "@/lib/email/gmail-config";

const env = (vars: Record<string, string | undefined>) => vars as NodeJS.ProcessEnv;

describe("isGmailSendEnabled", () => {
  it("is off in production unless turned on", () => {
    expect(isGmailSendEnabled(env({ NODE_ENV: "production" }))).toBe(false);
    expect(isGmailSendEnabled(env({ NODE_ENV: "production", GMAIL_SEND_ENABLED: "true" }))).toBe(true);
  });

  it("is on in development unless turned off", () => {
    expect(isGmailSendEnabled(env({ NODE_ENV: "development" }))).toBe(true);
    expect(isGmailSendEnabled(env({ NODE_ENV: "development", GMAIL_SEND_ENABLED: "false" }))).toBe(false);
  });
});

describe("isGoogleOAuthConfigured", () => {
  it("needs both the client id and secret", () => {
    expect(isGoogleOAuthConfigured(env({ GOOGLE_CLIENT_ID: "id" }))).toBe(false);
    expect(isGoogleOAuthConfigured(env({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s" }))).toBe(true);
  });
});

describe("gmailRedirectUri", () => {
  it("prefers the explicit value, then the app URL", () => {
    expect(gmailRedirectUri(env({ GOOGLE_REDIRECT_URI: "https://a.example/cb" }))).toBe("https://a.example/cb");
    expect(gmailRedirectUri(env({ NEXT_PUBLIC_APP_URL: "https://b.example/" }))).toBe(
      "https://b.example/api/auth/google/callback"
    );
    expect(gmailRedirectUri(env({}))).toBe("http://localhost:3000/api/auth/google/callback");
  });
});
