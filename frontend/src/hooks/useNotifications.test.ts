import { describe, expect, it } from 'vitest';
import { hasCurrentMarkAllFailure, unreadNotificationKey } from './useCustomer';

const notification = (id: string, read = false) => ({ id, read });

describe('bulk notification read failure state', () => {
  it('stays attached to the unread notifications that actually failed', () => {
    const failedUnread = [notification('first')];
    const failedUnreadKey = unreadNotificationKey(failedUnread);

    expect(hasCurrentMarkAllFailure(failedUnreadKey, failedUnread)).toBe(true);
    expect(hasCurrentMarkAllFailure(failedUnreadKey, [])).toBe(false);
    expect(hasCurrentMarkAllFailure(failedUnreadKey, [notification('later')])).toBe(false);
  });

  it('is stable when a refresh returns the same unread notifications in another order', () => {
    const failedUnreadKey = unreadNotificationKey([notification('first'), notification('second')]);

    expect(
      hasCurrentMarkAllFailure(failedUnreadKey, [notification('second'), notification('first')]),
    ).toBe(true);
  });
});
