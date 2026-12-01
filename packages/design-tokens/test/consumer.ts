// Type-level contract for consumers. Compiled with `tsc -p test/tsconfig.json` in the test suite.
import { vars, cssVar, colorTextIconPrimary, paletteGrey500, type TokenName } from '@ips/design-tokens';
import { light } from '@ips/design-tokens/values';
import { ipsMuiThemeOptions } from '@ips/design-tokens/mui';

const a: 'var(--ips-color-text-icon-primary)' = colorTextIconPrimary;
const b: string = vars.color.brand.primary;
const c = cssVar('spacing-4');
const d: TokenName = 'typography-body-font-size';
const e: string = light.color.text['icon-primary'];
const f: string = ipsMuiThemeOptions.colorSchemes.dark.palette.primary.main;
const g: 'var(--ips-palette-grey-500)' = paletteGrey500;
const h: TokenName = 'text-style-b14-regular';

// @ts-expect-error unknown token names are compile errors
cssVar('spacing-5');
// @ts-expect-error tokens that do not exist in Figma do not exist in code
vars.breakpoint;

export { a, b, c, d, e, f, g, h };
