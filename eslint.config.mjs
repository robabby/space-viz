import next from '@next/eslint-plugin-next';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import typescript from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['.next/**', 'next-env.d.ts']),
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [
      typescript.configs.recommended,
      next.configs['core-web-vitals'],
      reactHooks.configs.flat.recommended,
    ],
  },
  {
    files: ['src/app/layout.tsx'],
    // The App Router root layout loads this font stylesheet on every route.
    rules: { '@next/next/no-page-custom-font': 'off' },
  },
]);
