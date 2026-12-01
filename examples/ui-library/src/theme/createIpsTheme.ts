import type { CSSProperties } from 'react';
import { createTheme, type Theme, type ThemeOptions, type Components } from '@mui/material/styles';
import { ipsMuiThemeOptions } from '@ips/design-tokens/mui';
import {
  radiusButton,
  radiusInput,
  radiusCard,
  radiusChip,
  spacing2,
  spacing4,
  colorBorderDefault,
  colorBorderHover,
  colorBorderDisabled,
  colorBorderBrandDefault,
  colorBorderDividerDefault,
  colorFeedbackTextIconError,
  colorSurfaceBackground,
} from '@ips/design-tokens';

declare module '@mui/material/styles' {
  interface TypographyVariants {
    display: CSSProperties;
    label: CSSProperties;
  }
  interface TypographyVariantsOptions {
    display?: CSSProperties;
    label?: CSSProperties;
  }
}
declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    display: true;
    label: true;
  }
}

export interface CreateIpsThemeOptions {
  /** Default 'rtl'. Pair with stylis-plugin-rtl in the Emotion cache (unchanged from today). */
  direction?: 'rtl' | 'ltr';
  /**
   * @deprecated Both color schemes are now always included; switch at runtime with
   * MUI `useColorScheme().setMode()`. Kept so existing `createIpsTheme({ mode: 'dark' })` calls compile.
   */
  mode?: 'light' | 'dark';
  /** Escape hatch for app-specific overrides; merged last. Must not contain raw colors (ESLint enforces). */
  overrides?: ThemeOptions;
}

/** Component overrides use CSS variables only (Figma radius/border tokens), so they follow the active color scheme. */
const components: Components<Theme> = {
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: { root: { borderRadius: radiusButton, paddingInline: spacing4 } },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: {
        borderRadius: radiusInput,
        '& .MuiOutlinedInput-notchedOutline': { borderColor: colorBorderDefault },
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: colorBorderHover },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: colorBorderBrandDefault },
        '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: colorFeedbackTextIconError },
        '&.Mui-disabled .MuiOutlinedInput-notchedOutline': { borderColor: colorBorderDisabled },
      },
    },
  },
  MuiCard: { styleOverrides: { root: { borderRadius: radiusCard } } },
  MuiChip: { styleOverrides: { root: { borderRadius: radiusChip } } },
  MuiTableHead: { styleOverrides: { root: { backgroundColor: colorSurfaceBackground } } },
  MuiTableCell: { styleOverrides: { root: { borderColor: colorBorderDividerDefault, paddingBlock: spacing2 } } },
};

export function createIpsTheme({ direction = 'rtl', mode, overrides = {} }: CreateIpsThemeOptions = {}): Theme {
  return createTheme(
    {
      ...ipsMuiThemeOptions,
      ...(mode ? { defaultColorScheme: mode } : {}),
      direction,
      components,
    },
    overrides,
  );
}
