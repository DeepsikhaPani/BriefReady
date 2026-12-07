import { describe, expect, it } from "vitest";
import { encryptSecret } from "../security/crypto";
import { gmailStateValue, isValidGmailState, openGmailSession, sealGmailSession } from "../email/gmail-session";

const session = { userId: "user-a", accessToken: "token", refreshToken: "refresh", expiresAt: 123 };

describe("Gmail session cookie", () => {
  it("opens only for the account that connected it", () => {
    const cookie = sealGmailSession(session);
    expect(openGmailSession(cookie, "user-a")).toEqual(session);
    expect(openGmailSession(cookie, "user-b")).toBeNull();
  });

  it("rejects cookies from before connections were tied to accounts", () => {
    const legacy = encryptSecret(JSON.stringify({ accessToken: "token", refreshToken: null, expiresAt: 1 }));
    expect(openGmailSession(legacy, "user-a")).toBeNull();
  });

  it("rejects missing or tampered cookies", () => {
    expect(openGmailSession(undefined, "user-a")).toBeNull();
    expect(openGmailSession("not.a.cookie", "user-a")).toBeNull();
  });
});

describe("Gmail OAuth state", () => {
  it("must match the returned state and the signed-in account", () => {
    const cookie = gmailStateValue("abc123", "user-a");
    expect(isValidGmailState(cookie, "abc123", "user-a")).toBe(true);
    expect(isValidGmailState(cookie, "abc123", "user-b")).toBe(false);
    expect(isValidGmailState(cookie, "other", "user-a")).toBe(false);
    expect(isValidGmailState(undefined, "abc123", "user-a")).toBe(false);
    expect(isValidGmailState("abc123", "abc123", "user-a")).toBe(false);
  });
});
