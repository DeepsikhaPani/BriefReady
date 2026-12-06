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
      className={`inline-flex items-center gap-2 font-serif-display text-[22px] font-semibold tracking-[-0.01em] transition-colors ${
        inverse ? "text-white" : "text-ink"
      } ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt=""
        aria-hidden="true"
        className={`h-[1.15em] w-auto shrink-0 object-contain ${
          inverse ? "brightness-0 invert" : "dark:brightness-0 dark:invert"
        }`}
      />
      <span>
        BriefReady
      </span>
    </span>
  );
}
