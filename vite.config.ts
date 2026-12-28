import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths let the built game be served from any folder.
  base: './',
  build: {
    // Phaser alone is larger than the default warning limit.
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
