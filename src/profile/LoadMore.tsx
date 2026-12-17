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
        <p role="alert" className="text-sm text-red-400">
          Could not load more listens.
        </p>
      )}
      {hasMore && (
        <button
          type="button"
          onClick={onClick}
          disabled={loading}
          className="w-full cursor-pointer rounded-lg bg-[#1c192b] px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-[#26223b] hover:text-[#38bdf8] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Loading…" : "Load more"}
        </button>
      )}
    </>
  );
}
