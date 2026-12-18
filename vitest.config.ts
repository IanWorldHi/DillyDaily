import { defineConfig } from 'vitest/config';

// Unit tests run in Node by default. UI tests opt in to a DOM with `// @vitest-environment jsdom`.
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    restoreMocks: true,
  },
});
