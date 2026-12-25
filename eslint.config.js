import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // Granica architektury: logika domenowa nie zna Reacta, DOM-u ani magazynu danych.
    files: ['src/domain/**', 'src/engine/**', 'src/physics/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['react', 'react-dom', 'zustand', 'idb', '@/ui/*', '@/sims/*', '@/app/*', '@/storage/*', '@/figures/*'] },
      ],
    },
  },
  { files: ['tests/**', 'e2e/**', 'scripts/**'], rules: { '@typescript-eslint/no-non-null-assertion': 'off' } },
  { files: ['scripts/**'], languageOptions: { globals: { process: 'readonly', console: 'readonly', document: 'readonly' } } },
);
