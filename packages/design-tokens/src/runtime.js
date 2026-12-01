/**
 * Tiny framework-free helpers for micro-frontends. No React/MUI imports.
 */
const VERSION_VAR = '--ips-tokens-version';

/** Version of tokens.css currently loaded on the page ('' if none). */
export function loadedTokensVersion(doc = globalThis.document) {
  if (!doc) return '';
  return getComputedStyle(doc.documentElement).getPropertyValue(VERSION_VAR).trim().replace(/^"|"$/g, '');
}

/**
 * Called by an MFE at mount. If the shell already provides tokens.css, does nothing.
 * If not (standalone dev, or an old shell), injects the MFE's own copy via `load()`.
 * Warns when the page's tokens are older than the minor version this MFE was built against.
 *
 *   await ensureTokensCss(() => import('@ips/design-tokens/css/tokens.css'), '1.4.0');
 */
export async function ensureTokensCss(load, builtAgainst) {
  const current = loadedTokensVersion();
  if (!current) {
    await load();
    return 'injected';
  }
  const [cMaj, cMin] = current.split('.').map(Number);
  const [bMaj, bMin] = String(builtAgainst ?? current).split('.').map(Number);
  if (cMaj !== bMaj || cMin < bMin) {
    console.warn(`[@ips/design-tokens] page provides ${current}, this micro-frontend expects ^${builtAgainst}. Upgrade the shell first.`);
    return 'mismatch';
  }
  return 'present';
}

/** Sets the color scheme for token CSS and MUI (colorSchemeSelector: 'data-theme'). */
export function setColorScheme(scheme, root = globalThis.document?.documentElement) {
  root?.setAttribute('data-theme', scheme);
}
