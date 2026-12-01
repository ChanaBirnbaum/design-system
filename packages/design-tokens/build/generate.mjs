/**
 * Aggregates the per-theme Style Dictionary output (json/<theme>.flat.json) into the
 * multi-theme artifacts: JS/CJS + d.ts, MUI v7/v4 theme options, Tailwind v4/v3, SCSS, docs JSON.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const q = JSON.stringify;
const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k));

function setPath(obj, p, value) {
  let o = obj;
  p.slice(0, -1).forEach((k) => (o = o[k] ??= {}));
  o[p.at(-1)] = value;
}

/** Numeric px from a built dimension ('8px', '0.5rem' -> 8). */
const px = (v) => (String(v).endsWith('rem') ? parseFloat(v) * 16 : parseFloat(String(v)));
const isBreakpoint = (t) => t.path[0] === 'breakpoint';

/** Theme-agnostic reference used by `vars`: CSS var everywhere except breakpoints (media queries cannot read vars). */
function varRef(t) {
  if (isBreakpoint(t)) return t.value;
  if (t.type === 'typography') {
    const b = t.cssVar;
    return {
      fontFamily: `var(${b}-font-family)`,
      fontWeight: `var(${b}-font-weight)`,
      fontSize: `var(${b}-font-size)`,
      lineHeight: `var(${b}-line-height)`,
      letterSpacing: `var(${b}-letter-spacing)`,
    };
  }
  return `var(${t.cssVar})`;
}

function jsdoc(t, darkByName) {
  const fmt = (v) => (typeof v === 'object' ? JSON.stringify(v) : String(v));
  const lines = [];
  if (t.description) lines.push(t.description);
  lines.push(
    t.themeDependent
      ? `light: \`${fmt(t.value)}\` · dark: \`${fmt(darkByName.get(t.name)?.value)}\``
      : `value: \`${fmt(t.value)}\``,
  );
  lines.push(`CSS: \`${t.cssVar}\` · layer: ${t.layer}`);
  if (t.deprecated) {
    lines.push(`@deprecated since ${t.deprecated.since}; removed in ${t.deprecated.removeIn}. Use \`${t.deprecated.replacement}\`.`);
  }
  return `/**\n${lines.map((l) => ` * ${l}`).join('\n')}\n */`;
}

/** Literal TS type of a value. `ro: false` emits mutable types (needed where MUI expects mutable tuples). */
/** TS type of a value. wide=true: string/number instead of literals (values differ per theme and per release). */
function tsType(value, depth = 1, ro = true, wide = false) {
  if (typeof value === 'string') return wide ? 'string' : q(value);
  if (typeof value === 'number' || typeof value === 'boolean') return wide ? typeof value : String(value);
  if (Array.isArray(value)) return wide ? `${ro ? 'readonly ' : ''}string[]` : `${ro ? 'readonly ' : ''}[${value.map((v) => tsType(v, depth + 1, ro)).join(', ')}]`;
  const pad = '  '.repeat(depth);
  const body = Object.entries(value)
    .map(([k, v]) => `${pad}${ro ? 'readonly ' : ''}${key(k)}: ${tsType(v, depth + 1, ro, wide)};`)
    .join('\n');
  return `{\n${body}\n${'  '.repeat(depth - 1)}}`;
}

function esm(consts) {
  return consts.map(({ doc, name, value }) => `${doc ? doc + '\n' : ''}export const ${name} = ${value};`).join('\n');
}
function cjs(consts) {
  return (
    `'use strict';\nObject.defineProperty(exports, '__esModule', { value: true });\n` +
    consts.map(({ doc, name, value }) => `${doc ? doc + '\n' : ''}const ${name} = ${value};\nexports.${name} = ${name};`).join('\n')
  );
}

const HEADER = (version) => `/**\n * @ips/design-tokens v${version} — GENERATED FILE, DO NOT EDIT.\n * Source: packages/design-tokens/tokens (edit with npm run tokens).\n */\n`;

export async function generate({ dist, version }) {
  const read = async (f) => JSON.parse(await readFile(path.join(dist, f), 'utf8'));
  const light = await read('json/light.flat.json');
  const dark = await read('json/dark.flat.json');
  const darkByName = new Map(dark.map((t) => [t.name, t]));
  const lightByName = new Map(light.map((t) => [t.name, t]));
  const out = async (file, content) => {
    await mkdir(path.dirname(path.join(dist, file)), { recursive: true });
    await writeFile(path.join(dist, file), content);
  };
  const H = HEADER(version);

  // ---------- CSS bundle ----------
  const lightCss = await readFile(path.join(dist, 'css/light.css'), 'utf8');
  const darkCss = await readFile(path.join(dist, 'css/dark.css'), 'utf8');
  const autoCss = await readFile(path.join(dist, 'css/auto-dark.css'), 'utf8');
  const versionCss = `:root {\n  --ips-tokens-version: "${version}";\n}\n`;
  await out('css/tokens.css', `${H}${versionCss}${lightCss}${darkCss}`);
  await out('css/tokens.auto.css', `${H}${versionCss}${lightCss}${darkCss}${autoCss}`);

  // ---------- JS: vars (theme-agnostic) ----------
  const vars = {};
  for (const t of light) setPath(vars, t.path, varRef(t));
  const flat = light.map((t) => ({ doc: jsdoc(t, darkByName), name: t.js, value: q(varRef(t)) }));
  const names = light.flatMap((t) =>
    t.type === 'typography'
      ? [t.name, ...['font-family', 'font-weight', 'font-size', 'line-height', 'letter-spacing'].map((s) => `${t.name}-${s}`)]
      : [t.name],
  );

  const cssVarFn = {
    esm: `export function cssVar(name, fallback) {\n  return fallback === undefined ? \`var(--ips-\${name})\` : \`var(--ips-\${name}, \${fallback})\`;\n}`,
    cjs: `function cssVar(name, fallback) {\n  return fallback === undefined ? \`var(--ips-\${name})\` : \`var(--ips-\${name}, \${fallback})\`;\n}\nexports.cssVar = cssVar;`,
  };
  const indexConsts = [
    { name: 'TOKENS_VERSION', value: q(version) },
    { doc: '/** Theme-agnostic token references (CSS custom properties). Prefer named exports for tree-shaking. */', name: 'vars', value: JSON.stringify(vars, null, 2) },
    ...flat,
  ];
  await out('js/index.js', `${H}${esm(indexConsts)}\n${cssVarFn.esm}\n`);
  await out('js/index.cjs', `${H}${cjs(indexConsts)}\n${cssVarFn.cjs}\n`);
  await out(
    'js/index.d.ts',
    `${H}export declare const TOKENS_VERSION: ${q(version)};\n` +
      `/** Every public token name (kebab-case, without the --ips- prefix). */\n` +
      `export type TokenName =\n${names.map((n) => `  | ${q(n)}`).join('\n')};\n` +
      `export type IpsVars = ${tsType(vars)};\n` +
      `export declare const vars: IpsVars;\n` +
      light.map((t) => `${jsdoc(t, darkByName)}\nexport declare const ${t.js}: ${tsType(varRef(t))};`).join('\n') +
      `\n/** Build a CSS var reference with autocomplete on the token name. */\n` +
      `export declare function cssVar<N extends TokenName>(name: N, fallback?: string): \`var(--ips-\${N}\${string})\`;\n`,
  );

  // ---------- JS: raw values per theme ----------
  const nested = (list) => {
    const o = {};
    for (const t of list) setPath(o, t.path, t.value);
    return o;
  };
  const lightValues = nested(light);
  const darkValues = nested(dark);
  const valuesConsts = [
    { doc: '/** Raw resolved values for the light theme. Use only where CSS vars cannot work (canvas charts, color math, MUI v4). */', name: 'light', value: JSON.stringify(lightValues, null, 2) },
    { doc: '/** Raw resolved values for the dark theme. */', name: 'dark', value: JSON.stringify(darkValues, null, 2) },
    { name: 'values', value: '{ light, dark }' },
  ];
  await out('js/values.js', `${H}${esm(valuesConsts)}\n`);
  await out('js/values.cjs', `${H}${cjs(valuesConsts)}\n`);
  await out(
    'js/values.d.ts',
    `${H}export type ThemeName = 'light' | 'dark';\nexport type IpsValues = ${tsType(lightValues, 1, true, true)};\n` +
      `export declare const light: IpsValues;\nexport declare const dark: IpsValues;\nexport declare const values: Record<ThemeName, IpsValues>;\n`,
  );

  // ---------- MUI ----------
  // theme.* (tokens/semantic/theme.json) is shaped like an MUI palette (primary/main, text/primary, grey/50 ...).
  const v = (map, name) => {
    const t = map.get(name);
    if (!t) throw new Error(`MUI mapping: missing token ${name}`);
    return t.value;
  };
  const camelSeg = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());
  const palette = (list) => {
    const pal = {};
    for (const t of list) if (t.path[0] === 'theme') setPath(pal, t.path.slice(1).map(camelSeg), t.value);
    for (const req of ['primary.main', 'secondary.main', 'error.main', 'warning.main', 'info.main', 'success.main', 'text.primary', 'background.default', 'background.paper']) {
      if (req.split('.').reduce((o, k) => o?.[k], pal) === undefined) throw new Error(`MUI mapping: tokens/semantic/theme.json is missing "${req}"`);
    }
    return pal;
  };
  const typo = (name) => {
    const t = vars.typography?.[name];
    if (!t) throw new Error(`MUI mapping: missing typography style "${name}"`);
    return t;
  };
  const fw = vars['font-weight'] ?? {};
  // MUI convention: body1 = 16px, body2 = 14px  ->  Figma body-lg / body
  const typography = {
    fontFamily: vars['font-family'].base,
    htmlFontSize: 16,
    ...(fw.light ? { fontWeightLight: fw.light } : {}),
    ...(fw.regular ? { fontWeightRegular: fw.regular } : {}),
    ...(fw.medium ? { fontWeightMedium: fw.medium } : {}),
    ...(fw.bold ? { fontWeightBold: fw.bold } : {}),
    h1: typo('h1'),
    h2: typo('h2'),
    h3: typo('h3'),
    h4: typo('h4'),
    subtitle1: typo('subtitle1'),
    subtitle2: typo('subtitle2'),
    body1: typo('body-lg'),
    body2: typo('body'),
    caption: typo('caption'),
    button: { ...typo('button'), textTransform: 'none' },
    overline: { ...typo('overline'), textTransform: 'none' },
    // Extra variants from Figma (declare them via module augmentation in the UI library to use <Typography variant="display">)
    display: typo('display'),
    label: typo('label'),
  };
  const common = {
    typography,
    shape: { borderRadius: px(v(lightByName, 'radius-base')) },
    spacing: px(v(lightByName, 'spacing-base')),
    // Only when someone adds breakpoint.* (tokens/code); otherwise MUI keeps its defaults.
    ...(light.some(isBreakpoint) ? { breakpoints: { values: Object.fromEntries(light.filter(isBreakpoint).map((t) => [t.path[1], px(t.value)])) } } : {}),
  };
  const v7 = {
    cssVariables: { cssVarPrefix: 'ips-mui', colorSchemeSelector: 'data-theme' },
    colorSchemes: { light: { palette: palette(light) }, dark: { palette: palette(dark) } },
    ...common,
  };
  const v4Light = { palette: { type: 'light', ...palette(light) }, ...common };
  const v4Dark = { palette: { type: 'dark', ...palette(dark) }, ...common };
  const muiConsts = [
    { doc: '/** ThemeOptions for MUI v7 `createTheme()` (CSS variables + light/dark color schemes). No runtime MUI import. */', name: 'ipsMuiThemeOptions', value: JSON.stringify(v7, null, 2) },
    { doc: '/** ThemeOptions for MUI v4 `createMuiTheme()` (transition period only; removed in @ips/design-tokens 3.0). */', name: 'ipsMuiV4ThemeOptions', value: JSON.stringify({ light: v4Light, dark: v4Dark }, null, 2) },
  ];
  await out('mui/index.js', `${H}${esm(muiConsts)}\n`);
  await out('mui/index.cjs', `${H}${cjs(muiConsts)}\n`);
  await out(
    'mui/index.d.ts',
    `${H}/** Structural subset of MUI ThemeOptions; assignable to @mui/material ThemeOptions without importing MUI types. */\n` +
      `export declare const ipsMuiThemeOptions: ${tsType(v7, 1, false)};\n` +
      `export declare const ipsMuiV4ThemeOptions: { light: ${tsType(v4Light, 2, false)}; dark: ${tsType(v4Dark, 2, false)} };\n`,
  );

  // ---------- Tailwind v4 (CSS-first) ----------
  // color.* -> bg-brand-primary · palette.* -> bg-palette-grey-500 · chart.* -> bg-chart-mono-1
  const COLOR_GROUPS = { color: '', palette: 'palette-', chart: 'chart-' };
  const isTextComposite = (g) => g === 'typography' || g === 'text-style';
  const tw = [];
  const twRaw = [];
  for (const t of light) {
    const [g, ...rest] = t.path;
    const n = rest.join('-');
    if (t.deprecated) continue;
    if (g in COLOR_GROUPS) tw.push(`--color-${COLOR_GROUPS[g]}${n}: var(${t.cssVar});`);
    else if (g === 'radius') tw.push(`--radius-${n}: var(${t.cssVar});`);
    else if (g === 'elevation') tw.push(`--shadow-${n}: var(${t.cssVar});`);
    else if (g === 'font-family') tw.push(`--font-${n}: var(${t.cssVar});`, ...(n === 'base' ? [`--font-sans: var(${t.cssVar});`] : []));
    else if (g === 'font-weight') tw.push(`--font-weight-${n}: var(${t.cssVar});`);
    else if (g === 'font-size') tw.push(`--text-${n}: var(${t.cssVar});`);
    else if (g === 'line-height') tw.push(`--leading-${n}: var(${t.cssVar});`);
    else if (g === 'letter-spacing') tw.push(`--tracking-${n}: var(${t.cssVar});`);
    else if (isTextComposite(g)) {
      tw.push(
        `--text-${n}: var(${t.cssVar}-font-size);`,
        `--text-${n}--line-height: var(${t.cssVar}-line-height);`,
        `--text-${n}--font-weight: var(${t.cssVar}-font-weight);`,
        `--text-${n}--letter-spacing: var(${t.cssVar}-letter-spacing);`,
      );
    } else if (g === 'breakpoint' && n !== 'xs') twRaw.push(`--breakpoint-${n}: ${t.value};`);
  }
  const spacingUnit = light.find((t) => t.name === 'spacing-1');
  const resets = ['color', 'radius', 'font', 'font-weight', 'text', 'leading', 'tracking', ...(twRaw.length ? ['breakpoint'] : []), ...(light.some((t) => t.path[0] === 'elevation') ? ['shadow'] : [])];
  await out(
    'tailwind/theme.css',
    `${H}/* Usage (Tailwind v4):  @import "tailwindcss"; @import "@ips/design-tokens/tailwind/theme.css"; */\n` +
      `@import "../css/tokens.css";\n\n` +
      `/* Tailwind's default palette, radii and type scale are removed: only IPS tokens exist. */\n@theme {\n` +
      resets.map((r) => `  --${r}-*: initial;\n`).join('') +
      `  --color-transparent: transparent;\n  --color-current: currentColor;\n  --color-inherit: inherit;\n` +
      twRaw.map((l) => `  ${l}\n`).join('') +
      `}\n\n/* inline: utilities reference the --ips-* variables directly, so light/dark switches at runtime */\n@theme inline {\n` +
      (spacingUnit ? `  --spacing: var(${spacingUnit.cssVar}); /* p-1 = spacing-1, p-4 = spacing-4 ... */\n` : '') +
      tw.map((l) => `  ${l}`).join('\n') +
      `\n}\n`,
  );

  // ---------- Tailwind v3 preset ----------
  const preset = { theme: { colors: { transparent: 'transparent', current: 'currentColor', inherit: 'inherit' }, spacing: {}, borderRadius: {}, fontFamily: {}, fontWeight: {}, fontSize: {}, lineHeight: {}, letterSpacing: {} } };
  const T = preset.theme;
  for (const t of light) {
    if (t.deprecated) continue;
    const [g, ...rest] = t.path;
    const n = rest.join('-');
    const r = varRef(t);
    if (g === 'color') setPath(T.colors, rest, r);
    else if (g === 'palette' || g === 'chart') setPath(T.colors, [g, ...rest], r);
    else if (g === 'spacing') T.spacing[n] = r;
    else if (g === 'radius') T.borderRadius[n] = r;
    else if (g === 'font-family') Object.assign(T.fontFamily, { [n]: [r], ...(n === 'base' ? { sans: [r] } : {}) });
    else if (g === 'font-weight') T.fontWeight[n] = r;
    else if (g === 'font-size') T.fontSize[n] = r;
    else if (g === 'line-height') T.lineHeight[n] = r;
    else if (g === 'letter-spacing') T.letterSpacing[n] = r;
    else if (isTextComposite(g)) T.fontSize[n] = [r.fontSize, { lineHeight: r.lineHeight, fontWeight: r.fontWeight, letterSpacing: r.letterSpacing }];
    else if (g === 'breakpoint' && n !== 'xs') (T.screens ??= {})[n] = t.value;
  }
  const presetConsts = [{ doc: '/** Tailwind v3 preset. Requires @ips/design-tokens/css/tokens.css to be loaded. */', name: 'ipsTailwindPreset', value: JSON.stringify(preset, null, 2) }];
  await out('tailwind/preset.js', `${H}${esm(presetConsts)}\nexport default ipsTailwindPreset;\n`);
  await out('tailwind/preset.cjs', `${H}'use strict';\nmodule.exports = ${JSON.stringify(preset, null, 2)};\nmodule.exports.ipsTailwindPreset = module.exports;\nmodule.exports.default = module.exports;\n`);
  await out('tailwind/preset.d.ts', `${H}export declare const ipsTailwindPreset: { theme: Record<string, unknown> };\nexport default ipsTailwindPreset;\n`);

  // ---------- SCSS ----------
  const scssVar = (t) => `$ips-${t.name}`;
  const scssLines = light.map((t) => {
    const r = varRef(t);
    const val = typeof r === 'object' ? `var(${t.cssVar})` : r;
    return `${scssVar(t)}: ${val};${t.deprecated ? ` // @deprecated use $ips-${t.deprecated.replacement.replaceAll('.', '-')}` : ''}`;
  });
  const bps = light.filter(isBreakpoint);
  const bpBlock = bps.length
    ? `$ips-breakpoints: (\n${bps.map((t) => `  ${t.path[1]}: ${t.value}`).join(',\n')}\n);\n\n@mixin ips-up($bp) {\n  @media (min-width: map.get($ips-breakpoints, $bp)) {\n    @content;\n  }\n}\n\n`
    : '';
  const typoMixins = light
    .filter((t) => t.type === 'typography')
    .map((t) => `  ${q(t.path.join('-'))}: ${t.cssVar}`)
    .join(',\n');
  await out(
    'scss/_index.scss',
    `// @ips/design-tokens v${version} — GENERATED FILE, DO NOT EDIT.\n// Values are CSS custom properties (theme-aware). Load css/tokens.css once at the app root.\n@use 'sass:map';\n\n` +
      scssLines.join('\n') +
      `\n\n` +
      bpBlock +
      `// Keys are the token names: 'typography-h1', 'text-style-b14-regular' ...\n$ips-typography: (\n${typoMixins}\n);\n\n@mixin ips-typography($name) {\n  $base: map.get($ips-typography, $name);\n  @if not $base {\n    @error 'Unknown typography token: #{$name}';\n  }\n  font-family: var(#{$base}-font-family);\n  font-weight: var(#{$base}-font-weight);\n  font-size: var(#{$base}-font-size);\n  line-height: var(#{$base}-line-height);\n  letter-spacing: var(#{$base}-letter-spacing);\n}\n`,
  );
  const scssValues = (list, theme) =>
    `// Raw ${theme} values, for Sass math only (color.adjust ...). Prefer $ips-* vars from _index.scss.\n@use 'sass:string';\n\n$ips-${theme}: (\n` +
    list.filter((t) => t.type !== 'typography').map((t) => `  ${q(t.name)}: ${/[,\s(]/.test(String(t.value)) && t.type !== 'shadow' && t.type !== 'cubicBezier' ? `string.unquote(${q(t.value)})` : t.value}`).join(',\n') +
    `\n);\n`;
  await out('scss/_values-light.scss', scssValues(light, 'light'));
  await out('scss/_values-dark.scss', scssValues(dark, 'dark'));

  // ---------- Docs JSON + renames ----------
  const docs = light.map((t) => ({
    name: t.name,
    path: t.path,
    cssVar: t.cssVar,
    js: t.js,
    type: t.type,
    layer: t.layer,
    description: t.description,
    themeDependent: t.themeDependent,
    deprecated: t.deprecated,
    ref: t.ref,
    values: { light: t.value, dark: darkByName.get(t.name)?.value },
  }));
  await out('json/tokens.json', JSON.stringify({ version, tokens: docs }, null, 2) + '\n');
  const renames = Object.fromEntries(
    light.filter((t) => t.deprecated).map((t) => [t.name, t.deprecated.replacement.replaceAll('.', '-')]),
  );
  await out('json/renames.json', JSON.stringify(renames, null, 2) + '\n');
}
