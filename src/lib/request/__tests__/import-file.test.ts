import { describe, expect, it } from "vitest";
import { extractRequestText, parseEmail, stripQuotedReply } from "../import-file";

describe("request file import", () => {
  it("keeps plain text and markdown as written", () => {
    const r = extractRequestText("notes.md", "# Call notes\r\n\r\nNeeds a booking page.");
    expect(r).toEqual({ ok: true, text: "# Call notes\n\nNeeds a booking page." });
  });

  it("reads the subject and plain body of a simple email", () => {
    const raw = "From: Ana <ana@example.com>\r\nSubject: New site\r\nContent-Type: text/plain\r\n\r\nHi, we need a new site.\r\n";
    expect(parseEmail(raw)).toBe("Subject: New site\n\nHi, we need a new site.");
  });

  it("picks the text/plain part of a multipart email and decodes quoted-printable", () => {
    const raw = [
      "Subject: Redesign",
      'Content-Type: multipart/alternative; boundary="b1"',
      "",
      "--b1",
      "Content-Type: text/plain; charset=utf-8",
      "Content-Transfer-Encoding: quoted-printable",
      "",
      "Budget is =E2=82=AC5,000 and we want it fa=",
      "st.",
      "--b1",
      "Content-Type: text/html",
      "",
      "<p>ignored</p>",
      "--b1--",
    ].join("\r\n");
    expect(parseEmail(raw)).toBe("Subject: Redesign\n\nBudget is €5,000 and we want it fast.");
  });

  it("falls back to the HTML part as text", () => {
    const raw = 'Subject: Hi\nContent-Type: multipart/alternative; boundary=x\n\n--x\nContent-Type: text/html\n\n<p>Need a <b>shop</b></p><p>Soon</p>\n--x--';
    expect(parseEmail(raw)).toBe("Subject: Hi\n\nNeed a shop\nSoon");
  });

  it("drops quoted earlier replies", () => {
    expect(stripQuotedReply("Yes, Stripe.\n\nOn Mon, 1 Dec 2026 at 10:00, Sam wrote:\n> Which provider?")).toBe("Yes, Stripe.");
    expect(stripQuotedReply("Fine\n> old\nthanks")).toBe("Fine\nthanks");
  });

  it("refuses files it cannot read, and empty files", () => {
    expect(extractRequestText("brief.pdf", "%PDF").ok).toBe(false);
    expect(extractRequestText("empty.txt", "  \n").ok).toBe(false);
  });
});
