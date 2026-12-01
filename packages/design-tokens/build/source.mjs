/**
 * The token source (tokens/**.json) is written by developers:
 *
 *   { "palette": { "$type": "color",
 *       "primary": { "light": { "$value": "#006aff" } },                       <- same in both themes
 *       "grey":    { "50":    { "$value": { "light": "#f7fafc", "dark": "#1a202c" } } }   <- per theme
 *   } }
 *
 * compile() turns it into the per-theme token sets Style Dictionary reads (.tokens/, generated, git-ignored):
 *   <file>.json        tokens with one value
 *   <file>-light.json  the light side of per-theme tokens
 *   <file>-dark.json   the dark side
 *   $themes.json       light = plain + *-light, dark = plain + *-dark
 */
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sourceDir = path.join(root, 'tokens');
export const compiledDir = path.join(root, '.tokens');
export const THEMES = ['light', 'dark'];
export const LAYERS = ['core', 'semantic', 'component'];

export const isToken = (v) => v !== null && typeof v === 'object' && '$value' in v;
export const isThemed = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === 'dark,light';
export const hasModifier = (token) => Boolean(token.$extensions?.['studio.tokens']?.modify);

/** tokens/ file list, relative paths like "core/palette.json". */
export async function listSourceFiles(dir = sourceDir, prefix = '') {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (e.isDirectory()) out.push(...(await listSourceFiles(path.join(dir, e.name), `${prefix}${e.name}/`)));
    else if (e.name.endsWith('.json') && !e.name.startsWith('$')) out.push(`${prefix}${e.name}`);
  }
  return out.sort();
}

export async function readSource(file, dir = sourceDir) {
  return JSON.parse(await readFile(path.join(dir, file), 'utf8'));
}

/** Readable JSON: 2-space indent, short tokens on one line ({ "$value": "#fff" }). */
export function formatJson(value) {
  const inline = (v) => JSON.stringify(v, null, 1).replace(/\n\s*/g, ' ').replace(/\[ /g, '[').replace(/ \]/g, ']');
  const fmt = (v, indent) => {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return inline(v);
    const one = inline(v);
    if (isToken(v) && one.length + indent.length <= 110) return one;
    const entries = Object.entries(v);
    if (!entries.length) return '{}';
    const inner = indent + '  ';
    const val = (k, x) => (k === '$value' || k === '$extensions' ? inline(x) : fmt(x, inner));
    return `{\n${entries.map(([k, x]) => `${inner}${JSON.stringify(k)}: ${val(k, x)}`).join(',\n')}\n${indent}}`;
  };
  return fmt(value, '') + '\n';
}

export async function writeSource(file, json, dir = sourceDir) {
  await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
  await writeFile(path.join(dir, file), formatJson(json));
}

/** Split one source file into { plain, light, dark } DTCG objects (null when empty). */
export function split(node) {
  const out = { plain: {}, light: {}, dark: {} };
  const meta = {};
  for (const [k, v] of Object.entries(node)) {
    if (k.startsWith('$')) {
      meta[k] = v;
      continue;
    }
    if (isToken(v)) {
      if (isThemed(v.$value)) {
        out.light[k] = { ...v, $value: v.$value.light };
        out.dark[k] = { ...v, $value: v.$value.dark };
      } else if (hasModifier(v)) {
        // A modified alias (e.g. alpha) resolves differently per theme: keep it in both theme sets.
        out.light[k] = v;
        out.dark[k] = v;
      } else out.plain[k] = v;
    } else if (v && typeof v === 'object') {
      const sub = split(v);
      for (const side of ['plain', 'light', 'dark']) if (sub[side]) out[side][k] = sub[side];
    }
  }
  for (const side of ['plain', 'light', 'dark']) {
    if (!Object.keys(out[side]).length) out[side] = null;
    else out[side] = { ...meta, ...out[side] };
  }
  return out;
}

/** tokens/ -> .tokens/ (sets + $themes.json). Returns the theme definitions. */
export async function compile({ from = sourceDir, to = compiledDir } = {}) {
  await rm(to, { recursive: true, force: true });
  const sets = { plain: [], light: [], dark: [] };
  for (const file of await listSourceFiles(from)) {
    const parts = split(await readSource(file, from));
    const base = file.replace(/\.json$/, '');
    for (const side of ['plain', 'light', 'dark']) {
      if (!parts[side]) continue;
      const set = side === 'plain' ? base : `${base}-${side}`;
      await mkdir(path.dirname(path.join(to, `${set}.json`)), { recursive: true });
      await writeFile(path.join(to, `${set}.json`), JSON.stringify(parts[side], null, 2));
      sets[side].push(set);
    }
  }
  const themes = THEMES.map((theme) => ({
    id: `ips-${theme}`,
    name: theme,
    group: 'theme',
    selectedTokenSets: Object.fromEntries([...sets.plain, ...sets[theme]].sort().map((s) => [s, 'enabled'])),
  }));
  await writeFile(path.join(to, '$themes.json'), JSON.stringify(themes, null, 2));
  return themes;
}
