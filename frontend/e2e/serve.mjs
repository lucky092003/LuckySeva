import { build, preview } from 'vite';

const configFile = 'e2e/vite.config.ts';
await build({ configFile });
await preview({
  configFile,
  preview: { host: '127.0.0.1', port: Number(process.argv[2]), strictPort: true },
});
