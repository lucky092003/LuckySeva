import { Button } from '@/components/ui';

export function AdminBookingsLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="space-y-3 px-4 py-10 text-center">
      <p role="alert" className="text-sm font-semibold" style={{ color: 'var(--admin-text)' }}>
        Could not load bookings.
      </p>
      <Button className="min-h-11" onClick={onRetry}>Retry</Button>
    </div>
  );
}
