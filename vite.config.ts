import { resolve } from 'node:path';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

const root = resolve(import.meta.dirname, 'src/client');
export default defineConfig({
  root,
  plugins: [vue()],
  server: {
    host: 'localhost',
    strictPort: true,
    cors: false,
    fs: { allow: [root, resolve(root, '../shared'), resolve(root, '../../node_modules')] },
  },
  build: {
    outDir: resolve(root, '../../dist/client'),
    emptyOutDir: true,
  },
});
