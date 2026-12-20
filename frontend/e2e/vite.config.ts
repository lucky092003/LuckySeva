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
      if (!id.replaceAll('\\', '/').endsWith('/src/context/app-context.tsx')) return;
      const initializer = 'useState<Screen[]>(() => {';
      if (!source.includes(initializer)) throw new Error('Update the E2E screen fixture for the new app stack.');
      return source.replace(initializer, `${initializer}
        const fixtureStack = window.sessionStorage.getItem('luckyseva.e2e.screen-stack');
        if (fixtureStack) return JSON.parse(fixtureStack) as Screen[];
      `);
    },
  }],
}));
