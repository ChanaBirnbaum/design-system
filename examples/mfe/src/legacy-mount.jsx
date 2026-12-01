// legacyReports/src/mount.jsx (React 17 + MUI v4 remote, transition period only)
import React, { useEffect, useMemo, useState } from 'react';
import ReactDOM from 'react-dom';
import { createMuiTheme, ThemeProvider, StylesProvider, createGenerateClassName, jssPreset } from '@material-ui/core/styles';
import { create } from 'jss';
import rtl from 'jss-rtl';
import { ipsMuiV4ThemeOptions } from '@ips/design-tokens/mui';
import { ensureTokensCss } from '@ips/design-tokens/runtime';
import { ReportsApp } from './ReportsApp';

// v4 and v7 both emit global class names like "MuiButton-root"; prefix v4's so the generations never style each other.
const generateClassName = createGenerateClassName({ seed: 'v4', disableGlobal: true });
const jss = create({ plugins: [...jssPreset().plugins, rtl()] });

/** Follows <html data-theme> set by the shell, so v4 palettes switch together with the CSS variables. */
function useScheme() {
  const read = () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  const [scheme, setScheme] = useState(read);
  useEffect(() => {
    const obs = new MutationObserver(() => setScheme(read()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);
  return scheme;
}

function Root() {
  const scheme = useScheme();
  const theme = useMemo(() => createMuiTheme({ ...ipsMuiV4ThemeOptions[scheme], direction: 'rtl' }), [scheme]);
  return (
    <StylesProvider jss={jss} generateClassName={generateClassName}>
      <ThemeProvider theme={theme}>
        <ReportsApp />
      </ThemeProvider>
    </StylesProvider>
  );
}

export async function mount(el) {
  await ensureTokensCss(() => import('@ips/design-tokens/css/tokens.css'), '1.0.0');
  ReactDOM.render(<Root />, el);
  return () => ReactDOM.unmountComponentAtNode(el);
}
