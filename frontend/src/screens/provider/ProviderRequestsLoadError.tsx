import { Button, Card } from '@/components/ui';

export function ProviderRequestsLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="space-y-3 px-5 py-6 text-center shadow-sm">
      <p role="alert" className="text-sm font-semibold text-gray-800 dark:text-gray-100">
        Could not load new requests.
      </p>
      <Button className="min-h-11" onClick={onRetry}>Retry</Button>
    </Card>
  );
}
