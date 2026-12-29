import { PlayingBars } from "./PlayingBars";

export function LoadingSignal({
  label = "Loading",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`text-muted inline-flex items-center gap-2.5 font-mono text-[13px] font-bold tracking-[0.18em] uppercase ${className}`}
    >
      <PlayingBars className="h-3.5" />
      <span>{label}</span>
    </div>
  );
}
