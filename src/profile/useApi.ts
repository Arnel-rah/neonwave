import { useEffect, useState } from "react";

import { api } from "../lib/api";

interface Settled<T> {
  path: string;
  data: T | null;
  error: Error | null;
}

export function useApi<T>(path: string | null, refreshToken = 0) {
  const [settled, setSettled] = useState<Settled<T> | null>(null);

  useEffect(() => {
    if (path === null) return;
    let cancelled = false;
    api<T>(path)
      .then((data) => {
        if (!cancelled) setSettled({ path, data: data ?? null, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setSettled({
          path,
          data: null,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [path, refreshToken]);

  const current = settled !== null && settled.path === path ? settled : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: path !== null && current === null,
  };
}
