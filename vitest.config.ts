import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts'],
    benchmark: {
      include: ['bench/**/*.bench.ts'],
    },
    server: {
      deps: {
        external: [/\/dist\//],
      },
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json'],
      include: ['src/**/*.ts'],
    },
  },
});
