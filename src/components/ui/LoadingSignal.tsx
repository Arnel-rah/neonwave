import { LoaderCircle } from "lucide-react";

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
      <LoaderCircle
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none"
      />
      <span>{label}</span>
    </div>
  );
}
