import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Client review",
  // Review links are private to the people they're sent to.
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
