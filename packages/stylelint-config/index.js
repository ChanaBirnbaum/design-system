import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const tokensCss = require.resolve('@ips/design-tokens/css/tokens.css');

/** Properties whose values must be a token (CSS var / SCSS $ips-* var) or a neutral keyword. */
const TOKEN_ONLY = [
  '/color$/', 'fill', 'stroke', 'background', 'outline-color',
  'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'font',
  '/^margin/', '/^padding/', 'gap', 'row-gap', 'column-gap', 'inset', '/^inset-/',
  'border-radius', '/^border-.*-radius$/', 'box-shadow', 'z-index',
  'transition-duration', 'transition-timing-function', 'animation-duration', 'animation-timing-function',
];

export default {
  plugins: ['stylelint-declaration-strict-value', 'stylelint-value-no-unknown-custom-properties'],
  rules: {
    'scale-unlimited/declaration-strict-value': [
      TOKEN_ONLY,
      {
        ignoreVariables: true,
        ignoreFunctions: false,
        ignoreValues: [
          'inherit', 'initial', 'unset', 'revert', 'currentColor', 'transparent', 'none', 'auto', '0', '100%', 'normal',
          '/^calc\\(.*var\\(--ips-/', '/^-?var\\(--ips-/', '/^env\\(/',
        ],
        disableFix: true,
        message: 'Use an @ips/design-tokens variable for "${property}" (got "${value}"). See the tokens page in Storybook.',
      },
    ],
    'csstools/value-no-unknown-custom-properties': [true, { importFrom: [tokensCss] }],
    'color-no-hex': true,
    'color-named': 'never',
    'function-disallowed-list': ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklch', 'oklab'],
    'property-disallowed-list': [
      ['/^--ips-/'],
      { message: 'The --ips-* namespace is reserved for @ips/design-tokens; do not declare --ips-* properties locally.' },
    ],
  },
};
