import { runnerImport } from 'vite';

// Vite runs the checker because not every Node 22 understands TypeScript.
await runnerImport('./tools/content/check.ts', { configFile: false, logLevel: 'error' });
