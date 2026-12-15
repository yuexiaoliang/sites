import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import vue from 'eslint-plugin-vue';
import globals from 'globals';

export default [
  { ignores: ['.local/**', 'dist/**', 'coverage/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ['**/*.{ts,vue}'] })),
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
    rules: { 'vue/multi-word-component-names': ['error', { ignores: ['App'] }] },
  },
  {
    languageOptions: { ecmaVersion: 2025, sourceType: 'module' },
    rules: {
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-implicit-coercion': 'error',
    },
  },
  {
    files: ['*.js', '*.ts', 'scripts/**/*.ts', 'src/server/**/*.ts', 'tests/**/*.ts'],
    languageOptions: { globals: globals.nodeBuiltin },
  },
  { files: ['src/client/**/*.{ts,vue}'], languageOptions: { globals: globals.browser } },
  {
    files: ['tests/e2e/**/*.ts', 'tests/helpers/board.ts'],
    languageOptions: { globals: { ...globals.browser, ...globals.nodeBuiltin } },
  },
];
