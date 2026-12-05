import { describe, expect, it } from 'vitest';
import { ApiError } from '@/services/api';
import { payoutCancellationFailure } from './payoutCancellation';

describe('withdrawal cancellation feedback', () => {
  it.each([400, 404, 409])('refreshes a withdrawal that is no longer cancellable (%i)', (status) => {
    expect(payoutCancellationFailure(new ApiError('Unavailable', status))).toEqual({
      refreshStatement: true,
      message: 'This withdrawal is no longer available to cancel.',
    });
  });

  it('keeps the row available for retry when the result cannot be confirmed', () => {
    expect(payoutCancellationFailure(new ApiError('Unavailable', 503))).toEqual({
      refreshStatement: false,
      message: 'Could not confirm cancellation. Try again.',
    });
  });
});
