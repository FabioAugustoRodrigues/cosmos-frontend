import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const CORE_ONLY =
  'The core only imports its own files (RNF01). Use a port in src/core/ports and an adapter.';

export default defineConfig(
  globalIgnores(['dist/', 'coverage/']),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    files: ['src/core/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            // Any package, such as Phaser.
            { regex: '^[^.]', message: CORE_ONLY },
            { regex: '(^|/)(game|adapters)(/|$)', message: CORE_ONLY },
          ],
        },
      ],
      'no-restricted-syntax': ['error', { selector: 'ImportExpression', message: CORE_ONLY }],
    },
  },
  prettier,
);
