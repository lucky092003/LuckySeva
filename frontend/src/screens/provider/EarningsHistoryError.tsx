import { Button } from '@/components/ui';

export function EarningsHistoryError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="space-y-3 py-4">
      <p role="alert" className="text-sm font-medium text-gray-700 dark:text-gray-200">
        Could not load completed jobs and earnings.
      </p>
      <Button className="min-h-11" onClick={onRetry}>Retry earnings history</Button>
    </div>
  );
}
