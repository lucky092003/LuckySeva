import { expect, it, vi } from 'vitest';
import { saveAdminProfile } from './saveAdminProfile';

const current = { admin_name: 'Fixture Admin', admin_email: 'old@example.invalid' };
const draft = { admin_name: ' Updated Admin ', admin_email: ' new@example.invalid ' };

it('stops after a failed name write and returns no confirmed changes', async () => {
  const write = vi.fn().mockRejectedValue(new Error('Unavailable'));
  await expect(saveAdminProfile(current, draft, write)).resolves.toEqual({ saved: {}, failed: 'admin_name' });
  expect(write.mock.calls).toEqual([['admin_name', 'Updated Admin']]);
});

it('retains a confirmed name change when the email fails and retries only the email', async () => {
  const write = vi.fn()
    .mockResolvedValueOnce({ value: 'Updated Admin' })
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValueOnce({ value: 'new@example.invalid' });
  const result = await saveAdminProfile(current, draft, write);
  expect(result).toEqual({ saved: { admin_name: 'Updated Admin' }, failed: 'admin_email' });
  await expect(saveAdminProfile({ ...current, ...result.saved }, draft, write)).resolves.toEqual({
    saved: { admin_email: 'new@example.invalid' }, failed: null,
  });
  expect(write.mock.calls).toEqual([
    ['admin_name', 'Updated Admin'],
    ['admin_email', 'new@example.invalid'],
    ['admin_email', 'new@example.invalid'],
  ]);
});

it('skips unchanged fields and supports clearing an existing email', async () => {
  const write = vi.fn().mockResolvedValue({ value: '' });
  await saveAdminProfile(current, { ...current, admin_email: ' ' }, write);
  expect(write.mock.calls).toEqual([['admin_email', '']]);
});
