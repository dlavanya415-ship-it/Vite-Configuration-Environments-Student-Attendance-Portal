import path from 'path';
import {defineConfig} from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@config': path.resolve(import.meta.dirname, 'src/config'),
      '@data': path.resolve(import.meta.dirname, 'src/data'),
      '@types': path.resolve(import.meta.dirname, 'src/types'),
    },
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/__tests__/**/*.test.ts'],
    testTimeout: 10000,
  },
});
