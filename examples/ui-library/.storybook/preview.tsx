import '@ips/design-tokens/css/tokens.css';
// Rubik = the Figma font (font-family.base). Apps load it the same way (or from the internal CDN).
import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/600.css';
import '@fontsource/rubik/700.css';
import { useEffect, type ReactNode } from 'react';
import type { Preview, Decorator } from '@storybook/react-vite';
import { addons } from 'storybook/preview-api';
import { GLOBALS_UPDATED, SET_GLOBALS } from 'storybook/internal/core-events';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { createIpsTheme } from '../src/theme/createIpsTheme';

const theme = createIpsTheme({ direction: 'rtl' });

/**
 * MDX docs pages are not wrapped by decorators, so the toolbar value is applied to <html> directly.
 * Token CSS (and MUI, via colorSchemeSelector: 'data-theme') both key off this attribute.
 */
const applyScheme = (globals?: Record<string, unknown>) => {
  document.documentElement.setAttribute('data-theme', globals?.theme === 'dark' ? 'dark' : 'light');
  document.documentElement.setAttribute('dir', 'rtl');
};
const channel = addons.getChannel();
channel.on(SET_GLOBALS, ({ globals }) => applyScheme(globals));
channel.on(GLOBALS_UPDATED, ({ globals }) => applyScheme(globals));

/** Keeps MUI's color scheme and the tokens' data-theme attribute in sync with the toolbar. */
function SchemeSync({ scheme, children }: { scheme: 'light' | 'dark'; children: ReactNode }) {
  const { setMode } = useColorScheme();
  useEffect(() => setMode(scheme), [scheme, setMode]);
  return <>{children}</>;
}

const withIpsTheme: Decorator = (Story, context) => (
  <ThemeProvider theme={theme} disableTransitionOnChange>
    <SchemeSync scheme={context.globals.theme === 'dark' ? 'dark' : 'light'}>
      <CssBaseline />
      <Story />
    </SchemeSync>
  </ThemeProvider>
);

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'IPS color scheme',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [withIpsTheme],
  parameters: {
    options: { storySort: { order: ['Foundations', ['Colors', 'Typography', 'Spacing'], 'Components'] } },
  },
};

export default preview;
