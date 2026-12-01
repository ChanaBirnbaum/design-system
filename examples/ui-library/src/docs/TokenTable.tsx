import tokensJson from '@ips/design-tokens/json/tokens.json' with { type: 'json' };

interface DocToken {
  name: string;
  path: string[];
  cssVar: string;
  js: string;
  type: string;
  layer: string;
  description?: string;
  themeDependent: boolean;
  deprecated?: { since: string; removeIn: string; replacement: string };
  values: { light: unknown; dark: unknown };
}

const all = (tokensJson as { tokens: DocToken[] }).tokens;

const show = (v: unknown) => (typeof v === 'object' ? JSON.stringify(v) : String(v));

function Preview({ token }: { token: DocToken }) {
  const box = { width: 48, height: 32, borderRadius: 'var(--ips-radius-sm)', border: '1px solid var(--ips-color-border-default)' };
  if (token.type === 'color') return <div style={{ ...box, background: `var(${token.cssVar})` }} />;
  if (token.path[0] === 'spacing') return <div style={{ height: 12, width: `var(${token.cssVar})`, background: 'var(--ips-color-brand-secondary)' }} />;
  if (token.path[0] === 'radius') return <div style={{ ...box, borderRadius: `var(${token.cssVar})`, background: 'var(--ips-color-brand-tint-100)' }} />;
  if (token.path[0] === 'font-size') return <span style={{ fontSize: `var(${token.cssVar})` }}>אבג Abc</span>;
  if (token.type === 'typography') return <span style={{ font: `var(${token.cssVar})`, letterSpacing: `var(${token.cssVar}-letter-spacing)` }}>אבג Abc 123</span>;
  return null;
}

/**
 * Live token table for Storybook docs pages. Values are read from CSS at render time,
 * so the toolbar theme switch updates every swatch.
 *
 * <TokenTable prefix="color." />  <TokenTable prefix="palette." />  <TokenTable prefix="typography." />
 */
export function TokenTable({ prefix }: { prefix: string }) {
  const rows = all.filter((t) => t.name.startsWith(prefix.replaceAll('.', '-')));
  return (
    <div style={{ overflowX: 'auto' }}>
    <table style={{ width: '100%', borderCollapse: 'collapse', font: 'var(--ips-typography-body)' }}>
      <thead>
        <tr style={{ textAlign: 'start' }}>
          <th>תצוגה</th>
          <th>CSS</th>
          <th>JS</th>
          <th>Light</th>
          <th>Dark</th>
          <th>תיאור</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.name} style={{ borderTop: '1px solid var(--ips-color-border-default)', background: 'var(--ips-color-surface-surface)', opacity: t.deprecated ? 0.6 : 1 }}>
            <td><Preview token={t} /></td>
            <td><code dir="ltr">{t.cssVar}</code></td>
            <td><code dir="ltr">{t.js}</code></td>
            <td><code dir="ltr" style={{ wordBreak: 'break-all' }}>{show(t.values.light)}</code></td>
            <td><code dir="ltr" style={{ wordBreak: 'break-all' }}>{t.themeDependent ? show(t.values.dark) : '—'}</code></td>
            <td>
              {t.description}
              {t.deprecated && <strong> ⚠ deprecated → {t.deprecated.replacement}</strong>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
