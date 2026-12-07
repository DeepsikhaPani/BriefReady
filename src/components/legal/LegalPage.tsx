import Link from "next/link";
import { Wordmark } from "@/components/landing/Wordmark";

/** Read at build time; set CONTACT_EMAIL before building (see the Dockerfile). */
export function contactEmail(): string | null {
  const value = process.env.CONTACT_EMAIL?.trim();
  return value ? value : null;
}

export function ContactLine() {
  const email = contactEmail();
  return email ? (
    <a href={`mailto:${email}`} className="font-medium text-action underline underline-offset-2">
      {email}
    </a>
  ) : (
    <span>the contact address published by the operator of this service</span>
  );
}

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-rule">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" aria-label="BriefReady home">
            <Wordmark />
          </Link>
          <nav aria-label="Legal" className="flex gap-5 text-[15px]">
            <Link href="/privacy" className="text-graphite hover:text-ink">
              Privacy
            </Link>
            <Link href="/terms" className="text-graphite hover:text-ink">
              Terms
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
        <h1 className="text-[33px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[41px]">{title}</h1>
        <p className="mt-3 text-[15px] text-graphite">Last updated {updated}</p>
        <div className="mt-10 max-w-[65ch] space-y-8 text-[17px] leading-relaxed text-ink">{children}</div>
      </main>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[21px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
      {children}
    </section>
  );
}

export function LegalList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-graphite">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}
