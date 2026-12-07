import type { Metadata } from "next";
import { Wordmark } from "@/components/landing/Wordmark";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center bg-paper p-6 text-center">
      <Wordmark />
      <h1 className="mt-8 text-[26px] font-semibold tracking-[-0.015em] text-ink">This page doesn&apos;t exist</h1>
      <p className="mt-2 max-w-md text-[15px] text-graphite">
        The link may be mistyped or out of date.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <ButtonLink href="/">Go to BriefReady</ButtonLink>
        <ButtonLink href="/workspace" variant="secondary">
          Open the workspace
        </ButtonLink>
      </div>
    </main>
  );
}
