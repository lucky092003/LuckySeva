import { Button } from '@/components/ui';

export function ServiceLoadError({ unavailable, onRetry }: { unavailable: boolean; onRetry: () => void }) {
  return (
    <div className="space-y-3 px-6 py-12 text-center">
      <p role="alert" className="font-semibold text-gray-900 dark:text-gray-100">
        {unavailable ? 'This service is no longer available.' : 'Could not load this service.'}
      </p>
      {unavailable ? (
        <p className="text-sm text-gray-600 dark:text-gray-300">Go back to choose another service.</p>
      ) : (
        <Button className="min-h-11" onClick={onRetry}>Retry</Button>
      )}
    </div>
  );
}
