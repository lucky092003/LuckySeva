import { Button } from '@/components/ui';

export function AdminDashboardLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5" style={{ backgroundColor: 'var(--admin-bg)' }}>
      <div className="mx-auto my-auto w-full max-w-sm py-8 text-center">
        <div role="alert">
          <h1 className="text-xl font-bold" style={{ color: 'var(--admin-text)' }}>Could not load the dashboard</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--admin-text-muted)' }}>
            Booking and provider figures are temporarily unavailable.
          </p>
        </div>
        <Button className="mt-5 min-h-11" onClick={onRetry}>Retry</Button>
      </div>
    </section>
  );
}
