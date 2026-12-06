"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { SAMPLE_BAKERY_REQUEST } from "@/lib/sample-request";

const PREFILL_KEY = "briefready_prefill_request";
const MAX_CHARS = 15000;

/** Paste a client message and hand it to the workspace for analysis. */
export function AnalyzeForm({ id, rows = 5 }: { id: string; rows?: number }) {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) {
      setError("Paste a client message first, or use the sample.");
      textareaRef.current?.focus();
      return;
    }
    setSubmitting(true);
    try {
      window.sessionStorage.setItem(PREFILL_KEY, value);
    } catch {
      // Storage can be blocked; the workspace still opens.
    }
    router.push("/workspace");
  };

  const useSample = () => {
    setText(SAMPLE_BAKERY_REQUEST);
    setError(null);
    textareaRef.current?.focus();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <TextAreaField
        ref={textareaRef}
        id={id}
        label="Client message"
        rows={rows}
        maxLength={MAX_CHARS}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError(null);
        }}
        placeholder="Paste the email, chat thread or call notes here"
        aria-invalid={error ? true : undefined}
        hint={error ? <span className="text-missing">{error}</span> : "Up to 15,000 characters."}
        meta={text.length > 0 ? `${text.length.toLocaleString()} / 15,000` : undefined}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="lg" loading={submitting}>
          Analyze this message
        </Button>
        <Button variant="quiet" size="lg" onClick={useSample}>
          Use a sample message
        </Button>
      </div>
    </form>
  );
}
