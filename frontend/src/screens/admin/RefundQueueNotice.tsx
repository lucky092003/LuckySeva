export function RefundQueueNotice({ failed, onRetry }: {
  failed: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-3 py-8 text-center" style={{ color: 'var(--admin-text)' }}>
      {failed ? (
        <>
          <p role="alert">Could not load refunds.</p>
          <button type="button" onClick={onRetry} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
            Retry
          </button>
        </>
      ) : (
        <p>No refunds yet.</p>
      )}
    </div>
  );
}
