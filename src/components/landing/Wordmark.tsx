import Image from "next/image";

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
      {/* Served resized by next/image (the source PNG is ~280 KB); CSS keeps the same size. */}
      <Image
        src="/logo.png"
        alt=""
        aria-hidden="true"
        width={1295}
        height={837}
        sizes="64px"
        priority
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
