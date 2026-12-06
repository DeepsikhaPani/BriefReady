/** The BriefReady wordmark: "Ready" sits on a highlighter stroke. */
export function Wordmark({
  className = "",
  tone = "ink",
}: {
  className?: string;
  /** "inverse" is for dark blue backgrounds such as the landing hero. */
  tone?: "ink" | "inverse";
}) {
  const inverse = tone === "inverse";
  return (
    <span
      className={`font-serif-display text-[22px] font-semibold tracking-[-0.01em] transition-colors ${
        inverse ? "text-white" : "text-ink"
      } ${className}`}
    >
      Brief
      <span
        className={`mark mark-unclear ${inverse ? "text-[#1a1f2b]! [--mark-fill:#f6e27c]!" : ""}`}
      >
        Ready
      </span>
    </span>
  );
}
