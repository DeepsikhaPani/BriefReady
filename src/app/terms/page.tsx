import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalList, LegalPage, LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms for using BriefReady.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="7 December 2026">
      <p>By using BriefReady you agree to these terms. If you don&apos;t agree, please don&apos;t use the service.</p>

      <LegalSection title="The service">
        <p>
          BriefReady analyzes client messages you paste in and produces requirements, clarification questions, a
          project brief and related documents. It is provided as is. Features may change, and the service may be
          unavailable at times.
        </p>
      </LegalSection>

      <LegalSection title="Check the output">
        <p>
          The analysis is generated automatically, partly by AI. It can miss things or get them wrong. You are
          responsible for reviewing briefs, questions and estimates before you rely on them or send them to a client.
        </p>
      </LegalSection>

      <LegalSection title="Your content">
        <p>
          You keep ownership of everything you paste in and everything generated from it. You give us permission to
          process that content only to run the service for you, as described in the{" "}
          <Link href="/privacy" className="font-medium text-action underline underline-offset-2">
            privacy policy
          </Link>
          . Only paste content you are allowed to share with the service.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>Don&apos;t use BriefReady to:</p>
        <LegalList
          items={[
            "break the law or infringe anyone else's rights,",
            "upload malware or try to disrupt, overload or get around the service's limits and security,",
            "access other people's accounts or review links without permission.",
          ]}
        />
      </LegalSection>

      <LegalSection title="Your account">
        <p>
          Keep your sign-in details safe. You are responsible for activity on your account. We may suspend accounts
          that break these terms. You can delete your account at any time from the account page.
        </p>
      </LegalSection>

      <LegalSection title="Liability">
        <p>
          To the extent the law allows, the service is provided without warranties, and we are not liable for
          indirect or consequential losses, or for decisions made based on its output.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>We may update these terms. The date at the top shows when they last changed.</p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Questions about these terms: <ContactLine />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
