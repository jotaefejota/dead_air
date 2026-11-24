import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import importPlugin from 'eslint-plugin-import'
import typescriptEslintPlugin from '@typescript-eslint/eslint-plugin'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['coverage', 'dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['src/engine/**/*.{ts,tsx}'],
    plugins: {
      import: importPlugin,
      '@typescript-eslint': typescriptEslintPlugin,
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react',
              message: 'The narrative engine must not depend on React.',
            },
            {
              name: 'react-dom',
              message: 'The narrative engine must not depend on React DOM.',
            },
            {
              name: 'window',
              message: 'The narrative engine must not import browser APIs.',
            },
            {
              name: 'document',
              message: 'The narrative engine must not import browser APIs.',
            },
            {
              name: 'navigator',
              message: 'The narrative engine must not import browser APIs.',
            },
          ],
          patterns: [
            {
              group: ['react/*', 'react-dom/*'],
              message: 'The narrative engine must not depend on React or React DOM.',
            },
            {
              group: [
                '**/browser/**',
                '**/browser',
                '**/dom/**',
                '**/dom',
                '**/window/**',
                '**/window',
                '**/document/**',
                '**/document',
              ],
              message: 'The narrative engine must not import browser-only modules.',
            },
          ],
        },
      ],
    },
  },
])
