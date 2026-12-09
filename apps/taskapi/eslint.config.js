import tseslint from 'typescript-eslint';
import project from './eslint-rules/index.js';

export default tseslint.config(
  { ignores: ['dist/**', 'eslint-rules/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    plugins: { project },
    rules: {
      // R07: no any, explicit return types
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-function-return-type': ['error', { allowExpressions: true, allowTypedFunctionExpressions: true }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
      'project/r03-soft-delete': 'error',
      'project/r06-route-naming': 'error',
    },
  },
  {
    files: ['src/routes/**/*.ts'],
    rules: {
      'project/r01-error-format': 'error',
      'project/r02-validate-input': 'error',
    },
  },
);
