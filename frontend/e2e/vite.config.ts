import { defineConfig, mergeConfig } from 'vite';
import applicationConfig from '../vite.config';

// The app uses an internal screen stack. Seed it in this isolated server so
// every screen can be checked, including native-only and post-mutation screens.
export default mergeConfig(applicationConfig, defineConfig({
  build: { outDir: `node_modules/.cache/luckyseva-e2e-${process.env.VITE_APP_ROLE}` },
  cacheDir: `node_modules/.vite-e2e-${process.env.VITE_APP_ROLE}`,
  plugins: [{
    name: 'luckyseva-e2e-initial-screen',
    apply: 'build',
    enforce: 'pre',
    transform(source, id) {
      const normalizedId = id.replaceAll('\\', '/');
      if (normalizedId.endsWith('/src/services/api.ts')) {
        // Expose the real bundled API client only in the isolated E2E build.
        // Production Vite builds use the normal application config and never
        // install this browser test bridge.
        return `${source}
if (typeof window !== 'undefined') {
  Object.defineProperty(window, '__luckysevaE2EApi', { configurable: true, value: api });
}
`;
      }
      if (!normalizedId.endsWith('/src/context/app-context.tsx')) return;
      const initializer = 'useState<Screen[]>(() => {';
      if (!source.includes(initializer)) throw new Error('Update the E2E screen fixture for the new app stack.');
      return source.replace(initializer, `${initializer}
        const fixtureStack = window.sessionStorage.getItem('luckyseva.e2e.screen-stack');
        if (fixtureStack) return JSON.parse(fixtureStack) as Screen[];
      `);
    },
  }],
}));
