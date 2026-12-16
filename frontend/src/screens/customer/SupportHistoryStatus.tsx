import { Button } from '@/components/ui';

export function SupportHistoryStatus({ signedIn, loading, onRetry }: {
  signedIn: boolean;
  loading: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-3 px-4 py-8 text-center">
      {!signedIn ? (
        <p className="text-sm text-gray-700">Sign in to view your support tickets.</p>
      ) : loading ? (
        <p role="status" className="text-sm text-gray-700">Loading your support tickets…</p>
      ) : (
        <>
          <p role="alert" className="text-sm font-semibold text-gray-900">Could not load your support tickets.</p>
          <Button className="min-h-11" onClick={onRetry}>Retry ticket history</Button>
        </>
      )}
    </div>
  );
}
