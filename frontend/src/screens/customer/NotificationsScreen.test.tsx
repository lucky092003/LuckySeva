import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { NotificationsScreen } from './NotificationsScreen';

const state = vi.hoisted(() => ({
  notifications: [], unread: 0, loading: false, loadFailed: false, markAllFailed: false,
}));
vi.mock('@/hooks', () => ({ useNotifications: () => state }));
vi.mock('@/context/app-context', () => ({ useApp: () => ({ role: 'customer' }) }));
vi.mock('@/components/PhoneShell', () => ({ TopBar: ({ right }: { right?: ReactNode }) => right }));

it('offers a retry if notifications fail to load', () => {
  state.loadFailed = true;
  const markup = renderToStaticMarkup(<NotificationsScreen />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not load notifications.');
  expect(markup).toContain('>Retry</button>');
  expect(markup).not.toContain('No notifications');
});

it('shows the empty state when notifications load successfully', () => {
  state.loadFailed = false;
  const markup = renderToStaticMarkup(<NotificationsScreen />);
  expect(markup).toContain('No notifications');
  expect(markup).not.toContain('>Retry</button>');
});

it('announces a bulk read failure and keeps the bulk action available for retry', () => {
  state.unread = 1;
  state.markAllFailed = true;
  try {
    const markup = renderToStaticMarkup(<NotificationsScreen />);
    expect(markup).toContain('role="alert"');
    expect(markup).toContain('Could not mark notifications as read. Try again.');
    expect(markup).toContain('Mark all read');
  } finally {
    state.unread = 0;
    state.markAllFailed = false;
  }
});
