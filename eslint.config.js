import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // ui.tsx и модалки экспортируют утилиты (cx, plural) рядом с компонентами — это осознанно
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true, allowExportNames: ['cx', 'plural'] },
      ],
    },
  },
);
