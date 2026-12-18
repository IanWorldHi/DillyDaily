import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import globals from 'globals';

// Layering rules: storage writes happen only in the background (single writer), and code that
// runs in web pages (content scripts) may only use src/shared.
const noRepoOutsideBackground = {
  patterns: [
    {
      group: ['**/data/repo', '**/data/repo.*', '**/data/storage', '**/data/storage.*'],
      message:
        'Only src/background writes storage. Read through ui/hooks and write through ui/api.',
    },
    {
      group: ['**/background/**'],
      message: 'Extension pages talk to the background through ui/api messages.',
    },
  ],
};

export default tseslint.config(
  {
    ignores: [
      'dist',
      'dist-e2e',
      'blob-report',
      'release',
      'coverage',
      'playwright-report',
      'test-results',
      'node_modules',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, chrome: 'readonly' } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.name='eval']",
          message: 'No eval: extension CSP forbids it.',
        },
        {
          selector: "NewExpression[callee.name='Function']",
          message: 'No new Function: extension CSP forbids it.',
        },
        {
          selector: "MemberExpression[property.name='innerHTML']",
          message: 'Use textContent or React; never innerHTML.',
        },
      ],
    },
  },
  {
    files: [
      'src/ui/**/*.{ts,tsx}',
      'src/popup/**/*.{ts,tsx}',
      'src/options/**/*.{ts,tsx}',
      'src/arcade/**/*.{ts,tsx}',
    ],
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      'no-restricted-imports': ['error', noRepoOutsideBackground],
    },
  },
  {
    files: ['src/content/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^\\.\\./(?!shared/)',
              message: 'Content scripts run in web pages: import only from src/shared.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'e2e/**/*.ts', '*.config.{ts,js}'],
    languageOptions: { globals: { ...globals.node } },
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
);
