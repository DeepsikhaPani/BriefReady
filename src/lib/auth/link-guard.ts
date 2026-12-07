/** The parts of Better Auth's internal adapter the guard needs. */
export interface LinkGuardAdapter {
  findUserById(userId: string): Promise<{ id: string; emailVerified: boolean } | null>;
  findAccounts(userId: string): Promise<Array<{ id: string; providerId: string }>>;
  deleteAccount(id: string): Promise<void>;
  deleteUserSessions(userId: string): Promise<void>;
}

/**
 * Runs before Better Auth links a Google login to an existing account.
 *
 * Google has verified that the person owns the email. If the existing account never confirmed
 * it, whoever set its password may not be that person, so the password login is removed and
 * every session is signed out. Only the email's owner keeps access. Returns whether anything
 * was removed.
 */
export async function dropUnconfirmedPassword(
  account: { providerId: string; userId: string },
  adapter: LinkGuardAdapter
): Promise<boolean> {
  if (account.providerId !== "google") return false;
  const user = await adapter.findUserById(account.userId);
  if (!user || user.emailVerified) return false;
  const existing = await adapter.findAccounts(user.id);
  for (const other of existing) {
    if (other.providerId === "credential") await adapter.deleteAccount(other.id);
  }
  await adapter.deleteUserSessions(user.id);
  return true;
}
