import { useState } from "react";

import { fallbackCoverDataUrl } from "../utils/localLibrary";

interface CoverProps {
  url: string | null;
  alt: string;
  className?: string;
}

export function Cover({ url, alt, className = "h-11 w-11" }: CoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const failed = url !== null && failedUrl === url;
  const src = failed || !url ? fallbackCoverDataUrl(alt) : url;

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (url && !failed) setFailedUrl(url);
      }}
      className={`${className} shrink-0 rounded-none object-cover`}
    />
  );
}
