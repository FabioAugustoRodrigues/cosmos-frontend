import { defineConfig } from 'vitest/config';
import { contentPlugin } from './tools/content/contentPlugin.ts';
import { mapsPlugin } from './tools/maps/mapsPlugin.ts';
import { scenesPlugin } from './tools/scenes/scenesPlugin.ts';

export default defineConfig({
  // Relative paths let the built game be served from any folder.
  base: './',
  plugins: [contentPlugin(), mapsPlugin(), scenesPlugin()],
  build: {
    // Phaser alone is larger than the default warning limit.
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
  },
});
