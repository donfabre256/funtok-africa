import { useId } from "react";

/** Shared one-second pink/purple ribbon, with glow defined by theme tokens. */
export function CometLoader({ label = "Loading videos" }: { label?: string }) {
  const gradientId = `comet-${useId().replace(/:/g, "")}`;
  return (
    <div role="status" aria-label={label} className="comet-loader flex h-14 w-14 shrink-0 items-center justify-center">
      <svg aria-hidden="true" className="comet-ribbon h-12 w-12" viewBox="0 0 48 48">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" className="comet-head" />
            <stop offset="25%" className="comet-pink" stopOpacity="0.95" />
            <stop offset="60%" className="comet-purple" stopOpacity="0.7" />
            <stop offset="100%" className="comet-purple" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="none" stroke={`url(#${gradientId})`} strokeWidth="3.2" strokeLinecap="round" strokeDasharray="75 125" />
      </svg>
    </div>
  );
}