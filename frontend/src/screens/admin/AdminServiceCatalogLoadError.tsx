export function AdminServiceCatalogLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="space-y-3 px-4 py-10 text-center">
      <p role="alert" className="text-sm font-semibold" style={{ color: 'var(--admin-text)' }}>
        Could not load services and categories.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
      >
        Retry
      </button>
    </div>
  );
}
