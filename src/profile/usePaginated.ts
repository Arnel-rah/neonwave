import { useState } from "react";

import { api } from "../lib/api";
import { useApi } from "./useApi";

interface Page<T> {
  items: T[];
  next_cursor?: string;
}

interface ExtraPages<T> {
  base: string;
  items: T[];
  cursor: string | null;
}

export function usePaginated<T>(basePath: string) {
  const first = useApi<Page<T>>(basePath);
  const [extra, setExtra] = useState<ExtraPages<T> | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);

  const activeExtra = extra !== null && extra.base === basePath ? extra : null;
  const items = [...(first.data?.items ?? []), ...(activeExtra?.items ?? [])];
  const cursor = activeExtra ? activeExtra.cursor : (first.data?.next_cursor ?? null);

  async function loadMore() {
    if (cursor === null || loadingMore) return;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const page = await api<Page<T>>(`${basePath}&before=${encodeURIComponent(cursor)}`);
      setExtra((previous) => ({
        base: basePath,
        items: [
          ...(previous !== null && previous.base === basePath ? previous.items : []),
          ...page.items,
        ],
        cursor: page.next_cursor ?? null,
      }));
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  return {
    items,
    loading: first.loading,
    error: first.error,
    hasMore: cursor !== null,
    loadingMore,
    moreFailed,
    loadMore,
  };
}
