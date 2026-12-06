import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ProfessionalProfileLoadError } from './ProfessionalProfileScreen';

vi.mock('@/components/PhoneShell', () => ({ TopBar: () => null }));

it('provides a retry action when loading the profile fails', () => {
  const markup = renderToStaticMarkup(<ProfessionalProfileLoadError unavailable={false} onRetry={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('>Retry</button>');
});

it('explains that an unavailable professional cannot be opened', () => {
  const markup = renderToStaticMarkup(<ProfessionalProfileLoadError unavailable onRetry={vi.fn()} />);
  expect(markup).toContain('This profile is unavailable');
  expect(markup).not.toContain('>Retry</button>');
});
