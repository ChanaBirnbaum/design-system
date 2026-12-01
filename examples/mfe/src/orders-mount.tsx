// orders/src/mount.tsx (React 18 + MUI v7 remote)
import { createRoot, type Root } from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import { createIpsTheme } from '@ips/ui-library';
import { ensureTokensCss } from '@ips/design-tokens/runtime';
import { OrdersApp } from './OrdersApp';

const theme = createIpsTheme({ direction: 'rtl' });

export async function mount(el: HTMLElement): Promise<() => void> {
  // Inside the shell: tokens.css is already there -> 'present'. Standalone dev server: injects its own copy.
  const status = await ensureTokensCss(() => import('@ips/design-tokens/css/tokens.css'), '1.0.0');
  const hosted = status !== 'injected';
  const root: Root = createRoot(el);
  root.render(
    // Hosted: the shell's ThemeProvider already emitted --ips-mui-* variables; emitting them again
    // would duplicate the :root rules and fight over the color scheme.
    <ThemeProvider theme={theme} disableStyleSheetGeneration={hosted}>
      <OrdersApp />
    </ThemeProvider>,
  );
  return () => root.unmount();
}
