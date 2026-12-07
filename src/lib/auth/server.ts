import "server-only";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import { ensureIndexes, getDb, getMongoClient, isDatabaseEnabled } from "@/lib/db/client";
import { deleteAllUserData } from "@/lib/db/projects";
import { deliverAccountLink, isEmailVerificationRequired } from "@/lib/email/system-mailer";
import { AUTH_BASE_PATH } from "./constants";

const DAY = 60 * 60 * 24;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

function createAuth() {
  return betterAuth({
    appName: "BriefReady",
    baseURL: appUrl(),
    basePath: AUTH_BASE_PATH,
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: [appUrl()],
    // Standalone MongoDB (local Docker, Atlas M0 works either way) has no transactions.
    database: mongodbAdapter(getDb(), { client: getMongoClient(), transaction: false }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      // With verification on, sign-up doesn't sign in and gives the same answer for new and
      // existing emails, so the form can't be used to discover who has an account.
      autoSignIn: !isEmailVerificationRequired(),
      requireEmailVerification: isEmailVerificationRequired(),
      resetPasswordTokenExpiresIn: 60 * 60,
      async sendResetPassword({ user, url }) {
        await deliverAccountLink("reset", user.email, url);
      },
    },
    emailVerification: {
      sendOnSignUp: isEmailVerificationRequired(),
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }) {
        await deliverAccountLink("verify", user.email, url);
      },
    },
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          socialProviders: {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            },
          },
        }
      : {}),
    session: {
      expiresIn: 30 * DAY,
      updateAge: DAY,
    },
    user: {
      deleteUser: {
        enabled: true,
        // Remove everything the person stored before the account itself goes.
        beforeDelete: async (user) => {
          await deleteAllUserData(user.id);
        },
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 5 },
        "/change-password": { window: 60, max: 5 },
        "/delete-user": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 3 },
        "/send-verification-email": { window: 60, max: 3 },
      },
    },
    advanced: {
      cookiePrefix: "briefready",
    },
    telemetry: { enabled: false },
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as typeof globalThis & { __briefreadyAuth?: Auth };

/**
 * Accounts are on only when MONGODB_URI is set. In production they also need
 * BETTER_AUTH_SECRET: without it the session cookies would be signed with a guessable key.
 */
export function isAuthEnabled(): boolean {
  if (!isDatabaseEnabled()) return false;
  if (process.env.NODE_ENV === "production" && !process.env.BETTER_AUTH_SECRET?.trim()) return false;
  return true;
}

/** The Better Auth instance, or null when accounts are off. */
export function getAuth(): Auth | null {
  if (!isAuthEnabled()) return null;
  if (!globalForAuth.__briefreadyAuth) {
    globalForAuth.__briefreadyAuth = createAuth();
    void ensureIndexes().catch(() => {
      // Reported by /api/health; requests still work without the indexes.
    });
  }
  return globalForAuth.__briefreadyAuth;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

/** The signed-in user for this request, or null. Never throws. */
export async function getSessionUser(headers: Headers): Promise<SessionUser | null> {
  const auth = getAuth();
  if (!auth) return null;
  try {
    const session = await auth.api.getSession({ headers });
    if (!session) return null;
    const { id, name, email, createdAt } = session.user;
    return { id, name, email, createdAt: new Date(createdAt).toISOString() };
  } catch {
    return null;
  }
}
