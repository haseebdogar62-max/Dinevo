import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/.next/**',
      '**/storybook-static/**',
      '**/next-env.d.ts',
      '**/test-results/**',
      '**/playwright-report/**',
      '**/src/generated/**',
      '**/coverage/**',
      '**/.turbo/**',
      'database/generated/**',
      '**/*.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'no-console': 'error',
      eqeqeq: ['error', 'always'],
      // Raw unsafe SQL is banned everywhere. Use parameterized tagged templates only.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'MemberExpression[property.name=/^\\$(queryRawUnsafe|executeRawUnsafe)$/]',
          message: 'Unsafe raw SQL is banned. Use parameterized tagged templates ($queryRaw``).',
        },
        {
          selector: "NewExpression[callee.name='PrismaClient']",
          message:
            'Create PrismaClient only inside the database module (src/database). Use AppDb/AuthDb/PlatformDb.',
        },
      ],
    },
  },
  {
    // The database module and test helpers are allowed to construct clients.
    files: ['services/api/src/database/**/*.ts', 'services/api/test/**/*.ts', 'database/**/*.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['**/*.spec.ts', '**/*.test.ts', '**/test/**/*.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off', 'no-console': 'off' },
  },
  {
    // CLI scripts are allowed to print.
    files: ['database/scripts/**/*.ts', 'infrastructure/**/*.mjs', 'services/api/src/cli/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    // Web code (design system and the Next.js apps): accessibility, hooks, tokens-only colour,
    // and no dead controls.
    files: [
      'packages/design-system/**/*.{ts,tsx}',
      'apps/**/*.{ts,tsx}',
      'packages/web-core/**/*.{ts,tsx}',
    ],
    ...jsxA11y.flatConfigs.recommended,
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { ...jsxA11y.flatConfigs.recommended.plugins, 'react-hooks': reactHooks },
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$/]',
          message: 'No raw hex colours. Use design-token CSS variables (var(--cos-*)).',
        },
        {
          selector:
            "JSXAttribute[name.name=/^on(Click|Press|Submit)$/] > JSXExpressionContainer > ArrowFunctionExpression[body.type='BlockStatement'][body.body.length=0]",
          message: 'Empty handlers are banned. A control must do something.',
        },
        {
          selector:
            "JSXAttribute[name.name=/^on(Click|Press|Submit)$/] > JSXExpressionContainer > ArrowFunctionExpression[body.type='Identifier'][body.name='undefined']",
          message: 'No-op handlers are banned. A control must do something.',
        },
      ],
    },
  },
  {
    // Tests and stories may use no-op handlers for components under test.
    files: ['**/*.test.{ts,tsx}', '**/test-setup.ts'],
    rules: { 'no-restricted-syntax': 'off', 'jsx-a11y/no-autofocus': 'off' },
  },
  {
    files: ['**/*.stories.tsx'],
    rules: { 'jsx-a11y/no-autofocus': 'off' },
  },
);
