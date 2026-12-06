import { ApiError } from '@/services/api';

export function payoutCancellationFailure(error: unknown) {
  const refreshStatement = error instanceof ApiError && [400, 404, 409].includes(error.status);
  return {
    refreshStatement,
    message: refreshStatement
      ? 'This withdrawal is no longer available to cancel.'
      : 'Could not confirm cancellation. Try again.',
  };
}
