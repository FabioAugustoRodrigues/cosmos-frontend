import { defineConfig } from 'vitest/config';
import { contentPlugin } from './tools/content/contentPlugin.ts';

export default defineConfig({
  // Relative paths let the built game be served from any folder.
  base: './',
  plugins: [contentPlugin()],
  build: {
    // Phaser alone is larger than the default warning limit.
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
  },
});
