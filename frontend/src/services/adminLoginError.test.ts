import { expect, it } from 'vitest';
import { adminLoginErrorMessage, ApiError } from './api';

it('shows the server retry guidance for a throttled admin login', () => {
  const message = 'Too many admin sign-in attempts. Try again in a minute.';
  expect(adminLoginErrorMessage(new ApiError(message, 429))).toBe(message);
});

it('keeps the generic message for rejected credentials', () => {
  expect(adminLoginErrorMessage(new ApiError('Invalid admin credentials', 403)))
    .toBe('Invalid username or password.');
});
