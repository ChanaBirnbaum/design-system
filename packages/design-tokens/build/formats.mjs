import { PREFIX, PRIVATE_GROUPS } from './transforms.mjs';

const REF = /^\{([^}]+)\}$/; // a value that is exactly one alias, e.g. "{color.text.primary}"

/** Sets whose tokens change between light and dark. */
export const isThemeDependent = (token) => /-(light|dark)\.json$/.test(token.filePath);

/**
 * Tokens re-declared inside a theme scope: theme-dependent tokens AND every alias that
 * (transitively) points at one. Custom properties resolve var() on the element that declares
 * them, so aliases must be re-declared or nested [data-theme] scopes would keep the outer value.
 */
function themeScoped(tokens) {
  const byPath = new Map(tokens.map((t) => [t.path.join('.'), t]));
  const memo = new Map();
  const depends = (t) => {
    if (memo.has(t)) return memo.get(t);
    memo.set(t, false);
    const o = t.original.$value ?? t.original.value;
    const m = typeof o === 'string' && !t.original.$extensions?.['studio.tokens']?.modify && o.match(REF);
    const target = m && byPath.get(m[1]);
    const result = isThemeDependent(t) || Boolean(target && depends(target));
    memo.set(t, result);
    return result;
  };
  return tokens.filter(depends);
}

export const kebab = (path) => path.join('-');
export const cssVarName = (path) => `--${PREFIX}-${kebab(path)}`;
export const camel = (path) =>
  path
    .join('-')
    .replace(/[-_]+(\w)/g, (_, c) => c.toUpperCase())
    .replace(/^\w/, (c) => c.toLowerCase());


/**
 * If the token's original value is a single reference to another PUBLIC token,
 * emit var(--ips-...) so theme switches cascade (component -> semantic).
 * References to private primitives (palette.*) are resolved to their value.
 */
function cssValue(token) {
  // A modified alias (e.g. alpha) is not the same value as its target: emit the resolved value.
  if (token.original.$extensions?.['studio.tokens']?.modify) return token.$value ?? token.value;
  const original = token.original.$value ?? token.original.value;
  if (typeof original === 'string') {
    const m = original.match(REF);
    if (m && !PRIVATE_GROUPS.has(m[1].split('.')[0])) {
      return `var(${cssVarName(m[1].split('.'))})`;
    }
  }
  return token.$value ?? token.value;
}

/** Typography composites expand into sub-properties + a `font` shorthand. */
function typographyLines(token) {
  const base = cssVarName(token.path);
  const v = token.$value;
  const o = token.original.$value;
  const sub = (field, value) => {
    const m = typeof o?.[field] === 'string' && o[field].match(REF);
    return m ? `var(${cssVarName(m[1].split('.'))})` : value;
  };
  const family = sub('fontFamily', v.fontFamily);
  const weight = sub('fontWeight', v.fontWeight);
  const size = sub('fontSize', v.fontSize);
  const lh = sub('lineHeight', v.lineHeight);
  const ls = sub('letterSpacing', v.letterSpacing);
  return [
    `${base}-font-family: ${family};`,
    `${base}-font-weight: ${weight};`,
    `${base}-font-size: ${size};`,
    `${base}-line-height: ${lh};`,
    `${base}-letter-spacing: ${ls};`,
    `${base}: ${weight} ${size}/${lh} ${family};`,
  ];
}

function declarations(tokens) {
  const lines = [];
  for (const token of tokens) {
    const deprecated = token.$extensions?.['com.ips.deprecated'];
    const comment = deprecated
      ? ` /* @deprecated since ${deprecated.since}, use --${PREFIX}-${deprecated.replacement.replaceAll('.', '-')} */`
      : '';
    if ((token.$type ?? token.type) === 'typography') {
      lines.push(...typographyLines(token));
    } else {
      lines.push(`${cssVarName(token.path)}: ${cssValue(token)};${comment}`);
    }
  }
  return lines;
}

const indent = (lines, n) => lines.map((l) => ' '.repeat(n) + l).join('\n');

export const formats = {
  /**
   * options.theme      'light' | 'dark'
   * options.mode       'base'  -> :root + [data-theme="light"], all public tokens
   *                    'dark'  -> [data-theme="dark"], theme-scoped tokens only
   *                    'auto'  -> @media (prefers-color-scheme: dark), theme-scoped tokens only
   */
  'ips/css/theme': ({ dictionary, options }) => {
    const all = dictionary.allTokens;
    if (options.mode === 'base') {
      return `:root,\n[data-theme="light"] {\n${indent(declarations(all), 2)}\n}\n`;
    }
    const themed = themeScoped(all);
    if (options.mode === 'dark') {
      return `[data-theme="dark"] {\n  color-scheme: dark;\n${indent(declarations(themed), 2)}\n}\n`;
    }
    return (
      `@media (prefers-color-scheme: dark) {\n` +
      `  :root:not([data-theme="light"]) {\n    color-scheme: dark;\n${indent(declarations(themed), 4)}\n  }\n}\n`
    );
  },

  /** Machine-readable flat list; input for generate.mjs (JS, d.ts, MUI, Tailwind, SCSS, docs). */
  'ips/json/flat': ({ dictionary }) => {
    const scoped = new Set(themeScoped(dictionary.allTokens));
    const out = dictionary.allTokens.map((token) => {
      const original = token.original.$value ?? token.original.value;
      const ref = typeof original === 'string' ? original.match(REF)?.[1] : undefined;
      return {
        path: token.path,
        name: kebab(token.path),
        cssVar: cssVarName(token.path),
        js: camel(token.path),
        type: token.$type ?? token.type,
        value: token.$value ?? token.value,
        css: (token.$type ?? token.type) === 'typography' ? undefined : cssValue(token),
        ref: ref && !PRIVATE_GROUPS.has(ref.split('.')[0]) ? ref : undefined,
        description: token.$description ?? token.comment,
        themeDependent: scoped.has(token),
        deprecated: token.$extensions?.['com.ips.deprecated'],
        layer: layerOf(token),
      };
    });
    return JSON.stringify(out, null, 2) + '\n';
  },
};

export function layerOf(token) {
  if (/[\\/]component[\\/]/.test(token.filePath)) return 'component';
  if (/[\\/]semantic[\\/]/.test(token.filePath)) return 'semantic';
  return 'core';
}
