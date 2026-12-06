import { useId } from "react";

/**
 * Three layered mountain ridges. Each layer drifts at its own rate while the
 * page scrolls (driven by the --p variable on an ancestor), which gives the
 * horizon its depth. The front ridge is the colour of the section below it, so
 * the horizon melts into the page instead of ending on an edge.
 */
export function Ridges({ animate = true, className = "" }: { animate?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const layers = [
    {
      id: `${uid}-back`,
      d: "M0,200 L170,128 L330,172 L540,74 L745,152 L965,58 L1170,140 L1320,96 L1440,128 L1440,320 L0,320 Z",
      top: "var(--ridge-back)",
      bottom: "var(--ridge-mid)",
      opacity: 0.62,
      shift: "40px",
      delay: "0.05s",
    },
    {
      id: `${uid}-mid`,
      d: "M0,252 L245,150 L470,218 L720,118 L935,204 L1160,132 L1440,214 L1440,320 L0,320 Z",
      top: "var(--ridge-mid)",
      bottom: "var(--ridge-front)",
      opacity: 0.94,
      shift: "22px",
      delay: "0.15s",
    },
    {
      id: `${uid}-front`,
      d: "M0,296 L300,212 L560,272 L845,188 L1105,258 L1305,214 L1440,246 L1440,320 L0,320 Z",
      top: "var(--ridge-front)",
      bottom: "var(--hero-deep)",
      opacity: 1,
      shift: "0px",
      delay: "0.25s",
    },
  ];

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bottom-0 ${className}`}>
      {layers.map((layer) => (
        <div
          key={layer.id}
          className="parallax absolute inset-0"
          style={{ "--shift": layer.shift } as React.CSSProperties}
        >
          <svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            className={`absolute inset-0 h-full w-full ${animate ? "hero-ridge" : ""}`}
            style={{ "--d": layer.delay } as React.CSSProperties}
          >
            <defs>
              <linearGradient id={layer.id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: layer.top }} />
                <stop offset="100%" style={{ stopColor: layer.bottom }} />
              </linearGradient>
            </defs>
            <path d={layer.d} fill={`url(#${layer.id})`} opacity={layer.opacity} />
          </svg>
        </div>
      ))}
    </div>
  );
}
