import { LoadingSignal } from "../components/ui/LoadingSignal";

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
      {hasMore &&
        (loading ? (
          <LoadingSignal label="Loading more" />
        ) : (
          <button
            type="button"
            onClick={onClick}
            className="text-accent hover:text-magenta cursor-pointer font-mono text-[13px] font-bold tracking-[0.18em] uppercase transition-colors"
          >
            Load more
          </button>
        ))}
    </>
  );
}
