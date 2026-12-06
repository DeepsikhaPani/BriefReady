import { describe, expect, it } from "vitest";
import { extractJsonFromText } from "@/lib/analysis/gemini-client";

describe("extractJsonFromText", () => {
  it("parses strict JSON", () => {
    expect(extractJsonFromText('{"title":"Brief"}')).toEqual({ title: "Brief" });
  });

  it("accepts a trailing comma, which JSON.parse reports as an unquoted property name", () => {
    const loose = `{
      "requirements": [
        { "title": "Login", }
      ],
    }`;
    expect(extractJsonFromText(loose)).toEqual({
      requirements: [{ title: "Login" }],
    });
  });

  it("quotes bare keys and ignores comments", () => {
    const loose = `{
      // model note
      summary: "ok",
      count: 2,
    }`;
    expect(extractJsonFromText(loose)).toEqual({ summary: "ok", count: 2 });
  });

  it("closes a truncated object", () => {
    expect(extractJsonFromText('{"summary":"partial"')).toEqual({
      summary: "partial",
    });
  });
});
