// shell/src/bootstrap.tsx
import '@ips/design-tokens/css/tokens.css'; // the ONLY place tokens.css is loaded in production
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { createIpsTheme } from '@ips/ui-library';
import { setColorScheme } from '@ips/design-tokens/runtime';
import { App } from './App';

const stored = localStorage.getItem('ips-color-scheme');
const scheme = stored === 'dark' || stored === 'light'
  ? stored
  : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
setColorScheme(scheme); // <html data-theme="…"> before first paint of React

const theme = createIpsTheme({ direction: 'rtl' });

createRoot(document.getElementById('root')!).render(
  <ThemeProvider theme={theme} defaultMode={scheme} modeStorageKey="ips-color-scheme">
    <CssBaseline />
    <App />
  </ThemeProvider>,
);
