"use client";

import Link from "next/link";
import { useAccount } from "@/lib/account/useAccount";

/** The privacy line about accounts. Mentions sign-in only on servers that offer it. */
export function PrivacyAccountDetail() {
  const account = useAccount();
  const offered = account.status === "guest" || account.status === "signed_in";
  return (
    <>
      Open the workspace and start. Your projects are saved in this browser&apos;s local storage, and you can delete them
      at any time.
      {offered && (
        <>
          {" "}
          If you create an account, they&apos;re also saved to it so they open on any device. You can download or
          delete everything from your account page.
        </>
      )}
    </>
  );
}

/** "Sign in" in the landing nav for guests, "Account" once signed in, nothing without accounts. */
export function NavAccountLink({ inverse, className = "" }: { inverse: boolean; className?: string }) {
  const account = useAccount();
  if (account.status !== "guest" && account.status !== "signed_in") return null;
  const signedIn = account.status === "signed_in";
  return (
    <Link
      href={signedIn ? "/account" : "/signin?next=/workspace"}
      className={`h-9 items-center rounded-[var(--radius-control)] px-3 text-[14px] font-semibold transition-colors ${
        inverse ? "text-white/85 hover:text-white" : "text-graphite hover:text-ink"
      } ${className}`}
    >
      {signedIn ? "Account" : "Sign in"}
    </Link>
  );
}
