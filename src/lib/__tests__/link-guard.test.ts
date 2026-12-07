import { describe, expect, it } from "vitest";
import { dropUnconfirmedPassword, type LinkGuardAdapter } from "../auth/link-guard";

function fakeAdapter(emailVerified: boolean | null) {
  const calls = { deletedAccounts: [] as string[], sessionsCleared: [] as string[] };
  const adapter: LinkGuardAdapter = {
    findUserById: async (id) => (emailVerified === null ? null : { id, emailVerified }),
    findAccounts: async () => [
      { id: "acc-password", providerId: "credential" },
      { id: "acc-other", providerId: "github" },
    ],
    deleteAccount: async (id) => {
      calls.deletedAccounts.push(id);
    },
    deleteUserSessions: async (userId) => {
      calls.sessionsCleared.push(userId);
    },
  };
  return { adapter, calls };
}

describe("dropUnconfirmedPassword", () => {
  it("removes the password and signs out sessions when Google joins an unconfirmed account", async () => {
    const { adapter, calls } = fakeAdapter(false);
    expect(await dropUnconfirmedPassword({ providerId: "google", userId: "u1" }, adapter)).toBe(true);
    expect(calls.deletedAccounts).toEqual(["acc-password"]);
    expect(calls.sessionsCleared).toEqual(["u1"]);
  });

  it("leaves a confirmed account alone", async () => {
    const { adapter, calls } = fakeAdapter(true);
    expect(await dropUnconfirmedPassword({ providerId: "google", userId: "u1" }, adapter)).toBe(false);
    expect(calls).toEqual({ deletedAccounts: [], sessionsCleared: [] });
  });

  it("ignores other providers and missing users", async () => {
    const unconfirmed = fakeAdapter(false);
    expect(await dropUnconfirmedPassword({ providerId: "credential", userId: "u1" }, unconfirmed.adapter)).toBe(false);
    const missing = fakeAdapter(null);
    expect(await dropUnconfirmedPassword({ providerId: "google", userId: "u1" }, missing.adapter)).toBe(false);
    expect(unconfirmed.calls.deletedAccounts).toEqual([]);
    expect(missing.calls.sessionsCleared).toEqual([]);
  });
});
