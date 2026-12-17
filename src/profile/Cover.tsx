interface CoverProps {
  url: string | null;
  alt: string;
  className?: string;
}

export function Cover({ url, alt, className = "h-11 w-11" }: CoverProps) {
  if (url) {
    return (
      <img
        src={url}
        alt={alt}
        loading="lazy"
        className={`${className} shrink-0 rounded-lg object-cover`}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={`${className} shrink-0 rounded-lg bg-linear-to-br from-[#38bdf8]/30 to-[#e879f9]/30`}
    />
  );
}
