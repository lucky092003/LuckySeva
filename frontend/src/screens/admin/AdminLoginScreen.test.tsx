import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AdminLoginScreen } from './AdminLoginScreen';

vi.mock('@/context/app-context', () => ({ useApp: () => ({ adminAuthed: false }) }));
vi.mock('@/services/api', () => ({ api: {}, adminLoginErrorMessage: vi.fn(), setApiToken: vi.fn() }));

it('renders persistent credential labels and password-manager hints', () => {
  const markup = renderToStaticMarkup(<AdminLoginScreen />);
  expect(markup).toMatch(/<label[^>]*for="admin-username"[^>]*>Username<\/label>/);
  expect(markup).toMatch(/<label[^>]*for="admin-password"[^>]*>Password<\/label>/);
  expect(markup).toMatch(/<input[^>]*id="admin-username"[^>]*autoComplete="username"/i);
  expect(markup).toMatch(/<input[^>]*id="admin-password"[^>]*autoComplete="current-password"/i);
});

it('uses one native submit action and keeps the password toggle out of submission', () => {
  const markup = renderToStaticMarkup(<AdminLoginScreen />);
  expect(markup).toContain('<form');
  expect(markup.match(/type="submit"/g)).toHaveLength(1);
  expect(markup).toMatch(/<button type="submit" disabled=""/);
  expect(markup).toMatch(/<button type="button" aria-label="Show password"[^>]*\bsize-11\b/);
});
