interface LoadMoreProps {
  hasMore: boolean;
  loading: boolean;
  failed: boolean;
  onClick: () => void;
}

export function LoadMore({ hasMore, loading, failed, onClick }: LoadMoreProps) {
  return (
    <>
      {failed && (
        <p role="alert" className="text-danger text-sm">
          Could not load more listens.
        </p>
      )}
      {hasMore && (
        <button
          type="button"
          onClick={onClick}
          disabled={loading}
          className="border-line bg-surface text-ink hover:border-magenta hover:text-magenta w-full cursor-pointer rounded-none border-2 px-3 py-2 font-mono text-[10px] font-bold tracking-[0.18em] uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Loading…" : "Load more"}
        </button>
      )}
    </>
  );
}
