import type { Metadata } from "next";
import { ContactLine, LegalList, LegalPage, LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What BriefReady stores, where your client messages go, and how to delete your data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="7 December 2026">
      <p>
        BriefReady turns client messages into project briefs. Those messages are often private, so this page says
        plainly what is stored, where it goes, and how to remove it.
      </p>

      <LegalSection title="Without an account">
        <p>
          You can use BriefReady without signing up. Your projects are then kept only in your browser&apos;s local
          storage on your device. Clearing your browser data removes them.
        </p>
      </LegalSection>

      <LegalSection title="With an account">
        <p>When you create an account we store:</p>
        <LegalList
          items={[
            "Your email address, your name, and a hashed password (never the password itself).",
            "If you sign in with Google: the name, email address and profile picture Google shares with us. We don't receive your Google password.",
            "Your projects, so they sync between your devices.",
            "Sign-in sessions, which expire after 30 days without use.",
          ]}
        />
      </LegalSection>

      <LegalSection title="Where your text goes">
        <p>
          When you analyze a message or use the assistant, the text is sent to the AI provider this service is set up
          with (Google Gemini or an OpenAI-compatible provider), only to produce the result. Voice conversations go
          from your browser to Google&apos;s Gemini Live service. These providers process the content under their own
          terms. If no provider is configured, a rule-based analyzer runs on our server and the text goes nowhere else.
        </p>
      </LegalSection>

      <LegalSection title="Client review links">
        <p>
          When you create a review link, a copy of the brief is stored so your client can open it, and their answers
          are stored with it. Links expire after a set period (14 days by default) and are then deleted. Anyone with
          the link can open it, so share it only with your client.
        </p>
      </LegalSection>

      <LegalSection title="Email">
        <p>
          Password reset and email confirmation messages are sent through our email provider, Resend, which receives
          your email address and the message.
        </p>
      </LegalSection>

      <LegalSection title="Cookies and local storage">
        <p>We use only what the service needs to work:</p>
        <LegalList
          items={[
            "A session cookie that keeps you signed in.",
            "Local storage for your projects, drafts, the last open project and your light or dark theme.",
          ]}
        />
        <p>There are no advertising or analytics trackers.</p>
      </LegalSection>

      <LegalSection title="Abuse protection">
        <p>
          To limit abuse, requests are rate limited by IP address. The address is stored only as a keyed hash, and
          the counters are deleted after about a day.
        </p>
      </LegalSection>

      <LegalSection title="Deleting your data">
        <p>
          Deleting your account from the account page removes your account, your synced projects and your review
          links. Projects kept only in your browser are removed by deleting them in the workspace or clearing your
          browser data.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Questions about this policy or your data: <ContactLine />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
