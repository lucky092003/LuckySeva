import { defineConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default defineConfig({
  plugins: viteConfig.plugins,
  resolve: viteConfig.resolve,
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
