import { describe, it, expect } from "vitest";
import { InMemoryRateLimiterStore } from "@/lib/security/rate-limiter";
import { encryptSecret, decryptSecret } from "@/lib/security/crypto";
import {
  DEFAULT_ASSISTANT_PREFERENCES,
  processVoiceTurnContext,
} from "@/lib/voice/context-updater";
import {
  generateGroundedEmailDraft,
  validateEmailList,
} from "@/lib/email/generator";
import { runFallbackAnalysis } from "@/lib/analysis/fallback-analyzer";
import { SAMPLE_BAKERY_REQUEST } from "@/lib/sample-request";

describe("SecOps, Voice Context & Email Module Regression Tests", () => {
  it("enforces per-minute rate limits and concurrency locks", async () => {
    const store = new InMemoryRateLimiterStore();
    const ipHash = "test-hmac-ip-1";

    // Acquire and release 5 times (default per-minute limit is 5)
    for (let i = 0; i < 5; i++) {
      const res = await store.checkAndAcquire(ipHash);
      expect(res.allowed).toBe(true);
      await store.releaseConcurrency(ipHash);
    }

    // 6th request within the same minute must be rate-limited
    const blocked = await store.checkAndAcquire(ipHash);
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("rate_limited");
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Concurrency limit check on a fresh IP
    const ipHash2 = "test-hmac-ip-2";
    expect((await store.checkAndAcquire(ipHash2)).allowed).toBe(true);
    expect((await store.checkAndAcquire(ipHash2)).allowed).toBe(true);
    const concBlocked = await store.checkAndAcquire(ipHash2);
    expect(concBlocked.allowed).toBe(false);
    expect(concBlocked.reason).toBe("concurrency_limited");
  });

  it("encrypts and decrypts Gmail OAuth session secrets with AES-256-GCM", () => {
    const secret = JSON.stringify({
      accessToken: "ya29.test-token",
      refreshToken: "1//test-refresh",
    });
    const encrypted = encryptSecret(secret);
    expect(encrypted).not.toContain("ya29.test-token");
    expect(decryptSecret(encrypted)).toBe(secret);
    expect(decryptSecret("tampered.payload.data")).toBeNull();
  });

  it("creates and updates shared project context from voice utterances", async () => {
    const initial = await processVoiceTurnContext(
      "Build a website for our bakery with a homepage and menu page.",
      null,
      DEFAULT_ASSISTANT_PREFERENCES
    );

    expect(initial.updatedAnalysis.requirements.length).toBeGreaterThan(0);
    expect(initial.updatedAnalysis.requirements[0].source).toBe("voice");
    expect(
      initial.updatedAnalysis.requirements[0].decisionHistory?.length
    ).toBeGreaterThan(0);

    const followUp = await processVoiceTurnContext(
      "Also add a contact form and our deadline is May 20, 2027.",
      initial.updatedAnalysis,
      DEFAULT_ASSISTANT_PREFERENCES
    );

    expect(followUp.updatedAnalysis.brief.confirmedTimeline.value).not.toBe(
      "To be confirmed"
    );
    expect(
      followUp.updatedAnalysis.requirements.some((r) =>
        r.title.toLowerCase().includes("contact form")
      )
    ).toBe(true);

    const summaryTurn = await processVoiceTurnContext(
      "Please summarise the project so far.",
      followUp.updatedAnalysis,
      DEFAULT_ASSISTANT_PREFERENCES
    );
    expect(summaryTurn.assistantReply.toLowerCase()).toContain("confirmed");
  });

  it("validates email recipients and generates grounded drafts without hallucinating", () => {
    expect(validateEmailList("client@example.com").valid).toBe(true);
    expect(
      validateEmailList("a@example.com, b@company.co.uk").emails
    ).toHaveLength(2);
    expect(validateEmailList("not-an-email").valid).toBe(false);
    expect(validateEmailList("ok@test.com, bad-email").valid).toBe(false);

    const analysis = runFallbackAnalysis(SAMPLE_BAKERY_REQUEST);
    const draft = generateGroundedEmailDraft({
      template: "confirmed_scope",
      tone: "professional",
      analysis,
      brief: analysis.brief,
    });

    expect(draft.subject).toContain(analysis.brief.projectTitle.value);
    expect(draft.body).toContain("Timeline: To be confirmed");
    expect(draft.body).not.toContain("Stripe");
  });
});
