export function AdminPayoutQueueNotice({
  failed,
  onRetry,
}: {
  failed: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-3 px-4 py-10 text-center" style={{ color: 'var(--admin-text)' }}>
      {failed ? (
        <>
          <p role="alert" className="font-semibold">Could not load payouts.</p>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Retry
          </button>
        </>
      ) : (
        <p>No payouts yet.</p>
      )}
    </div>
  );
}
