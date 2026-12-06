import type { Metadata } from "next";
import { AccountShell } from "@/components/account/AccountShell";
import { AccountSettings } from "@/components/account/AccountSettings";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false },
};

export default function AccountPage() {
  return (
    <AccountShell wide>
      <AccountSettings />
    </AccountShell>
  );
}
