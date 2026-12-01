import { describe, it, expect, beforeAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// npm workspaces hoist dev tools to the repo root; fall back to the package's own node_modules.
// Runs TypeScript's JS entry through node: the .bin/tsc shim is a shell script that Windows can't exec directly.
const tscJs = [path.join(root, 'node_modules/typescript/bin/tsc'), path.join(root, '../../node_modules/typescript/bin/tsc')].find((f) => existsSync(f));
const tsc = (args, opts) => execFileSync(process.execPath, [tscJs, ...args], opts);
const dist = (f) => path.join(root, 'dist', f);
const read = (f) => readFile(dist(f), 'utf8');
const require = createRequire(import.meta.url);

let docs;
let byName;
beforeAll(async () => {
  execFileSync('node', ['build/build.mjs'], { cwd: root, stdio: 'pipe' });
  docs = JSON.parse(await read('json/tokens.json')).tokens;
  byName = new Map(docs.map((t) => [t.name, t]));
});

describe('Source → build', () => {
  it('every token in tokens/ is built, with its light and dark value', async () => {
    const { listSourceFiles, readSource, isToken, isThemed } = await import('../build/source.mjs');
    const walk = (node, trail, out) => {
      for (const [k, v] of Object.entries(node)) {
        if (k.startsWith('$')) continue;
        if (isToken(v)) out.push({ path: [...trail, k].join('-'), themed: isThemed(v.$value) });
        else if (v && typeof v === 'object') walk(v, [...trail, k], out);
      }
      return out;
    };
    for (const f of await listSourceFiles()) {
      for (const t of walk(await readSource(f), [], [])) {
        const built = byName.get(t.path);
        expect(built, `${f} › ${t.path}`).toBeDefined();
        if (t.themed) expect(built.themeDependent, t.path).toBe(true);
      }
    }
  });

  it('key values match the design (Figma components + ui-library decisions)', () => {
    const v = (n, theme = 'light') => byName.get(n).values[theme];
    expect(v('palette-primary-light')).toBe('#006aff');
    expect(v('theme-primary-main')).toBe('#006aff');
    expect(v('theme-primary-contrast-text', 'dark')).toBe('#ffffff');
    expect(v('theme-text-primary', 'dark')).toBe('#edf2f7');
    expect(v('theme-background-paper', 'dark')).toBe('#1a202c');
    expect(v('theme-action-hover')).toBe('#00033d14');
    expect(v('theme-action-hover', 'dark')).toBe('#4d9cff14');
    expect(v('button-primary-bg-hover')).toBe('#1a5dc4');
    expect(v('button-medium-height')).toBe('48px');
    expect(v('field-height')).toBe('48px');
    expect(v('field-radius')).toBe('8px');
    expect(v('switch-width')).toBe('48px');
    expect(v('font-family-base')).toBe('Rubik, Heebo, Inter, sans-serif');
    expect(v('typography-body-lg')).toMatchObject({ fontSize: '1rem', lineHeight: 1.5, fontWeight: 400 });
  });
});

describe('Design quality (ratchet against config/known-issues.json)', () => {
  it('no NEW contrast / dark-mode violations, and fixed issues are removed from the baseline', async () => {
    const { compare } = await import('../scripts/check-quality.mjs');
    const { added, fixed } = await compare();
    expect(added.map((a) => `${a.id} — ${a.detail}`), 'new violations').toEqual([]);
    expect(fixed.map((f) => f.id), 'fixed: delete these from known-issues.json').toEqual([]);
  });
});

describe('CSS output', () => {
  it('declares every public token and never leaks broken values', async () => {
    const css = await read('css/tokens.css');
    for (const t of docs) expect(css, t.name).toContain(`${t.cssVar}:`);
    expect(css).not.toMatch(/undefined|\[object Object\]|NaN/);
  });

  it('every var(--ips-*) reference points to a declared custom property', async () => {
    const css = await read('css/tokens.auto.css');
    const declared = new Set([...css.matchAll(/(--ips-[\w-]+):/g)].map((m) => m[1]));
    const used = [...css.matchAll(/var\((--ips-[\w-]+)/g)].map((m) => m[1]);
    for (const u of used) expect(declared.has(u), u).toBe(true);
  });

  it('stays within the size budget (6KB gzip)', async () => {
    const gz = gzipSync(await readFile(dist('css/tokens.css'))).length;
    expect(gz, `tokens.css is ${gz} bytes gzipped`).toBeLessThan(6144);
  });

  it('dark scope re-declares mode-dependent tokens and aliases only', async () => {
    const darkCss = await read('css/dark.css');
    expect(darkCss).toContain('--ips-palette-primary-dark: #4d9cff;');
    expect(darkCss).toContain('--ips-color-text-icon-primary: var(--ips-palette-gray-700);');
    expect(darkCss).toContain('--ips-theme-text-primary: var(--ips-palette-grey-800);');
    expect(darkCss).toContain('--ips-theme-action-hover: #4d9cff14;'); // modified alias: resolved per theme
    expect(darkCss).toContain('--ips-field-color-focus-ring: var(--ips-palette-secondary-75);');
    expect(darkCss).not.toContain('--ips-spacing-');
    expect(darkCss).not.toContain('--ips-font-size-');
  });
});

describe('JS output', () => {
  it('ESM and CJS expose the same API', async () => {
    const esm = await import(dist('js/index.js'));
    const cjs = require(dist('js/index.cjs'));
    expect(Object.keys(esm).sort()).toEqual(Object.keys(cjs).sort());
    expect(esm.colorTextIconPrimary).toBe('var(--ips-color-text-icon-primary)');
    expect(esm.vars.color.brand.primary).toBe('var(--ips-color-brand-primary)');
    expect(esm.vars.palette.primary.orenge).toBe('var(--ips-palette-primary-orenge)');
    expect(esm.cssVar('spacing-4')).toBe('var(--ips-spacing-4)');
    expect(esm.cssVar('spacing-4', '16px')).toBe('var(--ips-spacing-4, 16px)');
  });

  it('values expose resolved light and dark values', async () => {
    const { light, dark } = await import(dist('js/values.js'));
    expect(light.color.text['icon-primary']).toBe('#00033d');
    expect(dark.color.text['icon-primary']).toBe('#cbd5e0');
    expect(light.chart.mono['1']).toBe('#e0edfb');
    expect(light.typography['body-lg']).toMatchObject({ fontSize: '1rem', lineHeight: 1.5, fontWeight: 400 });
  });

  it('type declarations compile and reject unknown token names', () => {
    tsc(['-p', 'test/tsconfig.json'], { cwd: root, stdio: 'pipe' });
  });

  it('type declarations also resolve for legacy "moduleResolution": "Node" consumers (typesVersions)', async () => {
    const { mkdtemp, mkdir, symlink, copyFile, writeFile: write, rm: remove } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const dir = await mkdtemp(path.join(tmpdir(), 'ips-node10-'));
    await mkdir(path.join(dir, 'node_modules/@ips'), { recursive: true });
    // 'junction' needs no admin rights on Windows; the type is ignored elsewhere.
    await symlink(root, path.join(dir, 'node_modules/@ips/design-tokens'), 'junction');
    await copyFile(path.join(root, 'test/consumer.ts'), path.join(dir, 'consumer.ts'));
    await write(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2020', module: 'ESNext', moduleResolution: 'Node', ignoreDeprecations: '6.0', strict: true, noEmit: true, skipLibCheck: true }, files: ['consumer.ts'] }));
    try {
      tsc(['-p', dir], { cwd: dir, stdio: 'pipe' });
    } finally {
      await remove(dir, { recursive: true, force: true });
    }
  });
});

describe('MUI v7 theme (from theme.*)', () => {
  it('createTheme accepts the options and emits [data-theme] scoped CSS variables', async () => {
    const { createTheme } = await import('@mui/material/styles');
    const { ipsMuiThemeOptions } = await import(dist('mui/index.js'));
    const theme = createTheme(ipsMuiThemeOptions);
    expect(theme.palette.primary.main).toBe('#006aff');
    expect(theme.palette.primary.contrastText).toBe('#ffffff');
    expect(theme.palette.error.main).toBe('#c8102e');
    expect(theme.palette.grey[500]).toBe('#718096');
    expect(theme.palette.action.hover).toBe('#00033d14');
    expect(theme.colorSchemes.dark.palette.background.default).toBe('#0f1623');
    expect(theme.vars.palette.primary.main).toMatch(/^var\(--ips-mui-palette-primary-main/);
    expect(theme.typography.fontFamily).toBe('var(--ips-font-family-base)');
    expect(theme.palette.action.disabledBackground).toBe('#00033d1f');
    expect(theme.typography.body1.fontSize).toBe('var(--ips-typography-body-lg-font-size)');
    expect(theme.typography.body2.fontSize).toBe('var(--ips-typography-body-font-size)');
    expect(theme.typography.button.textTransform).toBe('none');
    expect(theme.typography.display.fontSize).toBe('var(--ips-typography-display-font-size)');
    expect(theme.shape.borderRadius).toBe(8);
    expect(theme.spacing(2)).toBe('calc(2 * var(--ips-mui-spacing, 8px))'); // spacing-base = 8
    const selectors = theme.generateStyleSheets().flatMap((s) => Object.keys(s));
    expect(selectors).toContain('[data-theme="dark"]');
  });

  it('MUI v4 options keep palette.type for createMuiTheme', async () => {
    const { ipsMuiV4ThemeOptions } = await import(dist('mui/index.js'));
    expect(ipsMuiV4ThemeOptions.dark.palette.type).toBe('dark');
    expect(ipsMuiV4ThemeOptions.light.palette.primary.main).toBe('#006aff');
  });
});

describe('Tailwind v4', () => {
  it('theme.css compiles and utilities resolve to --ips-* variables', async () => {
    const { compile } = await import('@tailwindcss/node');
    const input = `@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);\n@import "./dist/tailwind/theme.css";`;
    const compiler = await compile(input, { base: root, onDependency: () => {} });
    const css = compiler.build(['bg-brand-primary', 'text-text-icon-primary', 'bg-palette-grey-500', 'bg-chart-mono-1', 'p-4', 'gap-6', 'text-body', 'text-h32-bold', 'text-2xl', 'rounded-card', 'tracking-wide', 'leading-snug', 'font-semibold', 'font-sans', 'md:flex', 'bg-red-500', 'shadow-overlay']);
    expect(css).toContain('background-color: var(--ips-color-brand-primary)');
    expect(css).toContain('color: var(--ips-color-text-icon-primary)');
    expect(css).toContain('background-color: var(--ips-palette-grey-500)');
    expect(css).toContain('font-size: var(--ips-typography-body-font-size)');
    expect(css).toContain('font-size: var(--ips-text-style-h32-bold-font-size)');
    expect(css).toContain('font-size: var(--ips-font-size-2xl)');
    expect(css).toMatch(/padding: calc\(var\(--ips-spacing-1\) \* 4\)/);
    expect(css).toContain('border-radius: var(--ips-radius-card)');
    expect(css).toContain('letter-spacing: var(--ips-letter-spacing-wide)');
    expect(css).toContain('font-family: var(--ips-font-family-base)');
    expect(css).toMatch(/@media \(width >= 48rem\)/); // breakpoints: Tailwind defaults (none in Figma)
    expect(css).not.toContain('.bg-red-500'); // default palette removed: off-system colors do not exist
    expect(css).toContain('.shadow-overlay'); // elevation.* -> shadow-*
  });
});

describe('SCSS', () => {
  it('compiles with variables and the typography mixin', async () => {
    const sass = await import('sass');
    const { css } = sass.compileString(
      `@use 'index' as t;\n.card { color: t.$ips-color-text-icon-primary; padding: t.$ips-spacing-4; border-radius: t.$ips-radius-card; @include t.ips-typography('typography-body'); }\n.x { @include t.ips-typography('text-style-b14-regular'); }`,
      { loadPaths: [dist('scss')] },
    );
    expect(css).toContain('color: var(--ips-color-text-icon-primary)');
    expect(css).toContain('padding: var(--ips-spacing-4)');
    expect(css).toContain('font-size: var(--ips-typography-body-font-size)');
    expect(css).toContain('font-size: var(--ips-text-style-b14-regular-font-size)');
  });

  it('raw value maps compile for both themes without deprecation warnings', async () => {
    const sass = await import('sass');
    for (const theme of ['light', 'dark']) {
      const warnings = [];
      const { css } = sass.compileString(
        `@use 'sass:map';\n@use 'values-${theme}' as v;\n.a { color: map.get(v.$ips-${theme}, 'color-text-icon-primary'); font-family: map.get(v.$ips-${theme}, 'font-family-base'); }`,
        { loadPaths: [dist('scss')], logger: { warn: (m) => warnings.push(m) } },
      );
      expect(css).toMatch(/color: #/);
      expect(css).toContain('Rubik');
      expect(warnings).toEqual([]);
    }
  });
});
