import noHardcodedDesignValues from './rules/no-hardcoded-design-values.js';

const plugin = {
  meta: { name: '@ips/eslint-plugin', version: '1.0.0' },
  rules: { 'no-hardcoded-design-values': noHardcodedDesignValues },
  configs: {},
};

/** Flat config preset: `import ips from '@ips/eslint-plugin'; export default [ips.configs.recommended];` */
plugin.configs.recommended = {
  name: '@ips/recommended',
  files: ['**/*.{js,jsx,ts,tsx}'],
  ignores: ['**/*.stories.*', '**/*.test.*', '**/dist/**'],
  plugins: { '@ips': plugin },
  rules: {
    '@ips/no-hardcoded-design-values': 'error',
    'no-restricted-imports': [
      'error',
      {
        paths: [
          {
            name: '@ips/design-tokens/values',
            message: 'Raw values bypass theming. Use CSS-var exports from "@ips/design-tokens" (allowed only in charts/canvas code via an eslint-disable with justification).',
          },
        ],
        patterns: [{ group: ['@ips/design-tokens/dist/*'], message: 'Import from the package entry points, not dist/.' }],
      },
    ],
  },
};

export default plugin;
