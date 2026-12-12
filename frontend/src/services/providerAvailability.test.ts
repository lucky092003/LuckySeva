import { afterEach, beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_API_URL', 'https://api.test');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([false, true])('sends the requested booking availability (%s)', async (acceptingJobs) => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json({ accepting_jobs: acceptingJobs }));
  vi.stubGlobal('fetch', fetchMock);

  const { api } = await import('./api');
  await expect(api.provider.setAcceptingJobs(acceptingJobs)).resolves.toEqual({ accepting_jobs: acceptingJobs });
  expect(fetchMock).toHaveBeenCalledWith('https://api.test/provider/availability', expect.objectContaining({
    method: 'PUT',
    body: JSON.stringify({ accepting_jobs: acceptingJobs }),
  }));
});
