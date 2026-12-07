import { describe, expect, it } from "vitest";
import { isSafeToSend, prefillFor } from "../follow-ups";

describe("assistant follow-up chips", () => {
  it("sends questions and commands", () => {
    expect(isSafeToSend("Which questions block the quote?")).toBe(true);
    expect(isSafeToSend("Draft the email to the client")).toBe(true);
    expect(isSafeToSend("Summarize my project")).toBe(true);
    expect(isSafeToSend("Open questions")).toBe(true);
  });

  it("never sends statements of fact on tap", () => {
    expect(isSafeToSend("The client said the budget is $4,000")).toBe(false);
    expect(isSafeToSend("Launch date is 1 March")).toBe(false);
    expect(isSafeToSend("")).toBe(false);
  });

  it("prefills a statement up to its value", () => {
    expect(prefillFor("The client said the budget is $4,000")).toBe("The client said ");
    expect(prefillFor("Launch date is 1 March.")).toBe("Launch date is ");
    expect(prefillFor("Stripe for payments")).toBe("Stripe for payments ");
  });
});
