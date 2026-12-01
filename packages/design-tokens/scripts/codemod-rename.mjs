#!/usr/bin/env node
/**
 * Rewrites usages of deprecated tokens to their replacements, using dist/json/renames.json.
 * Rewrites CSS vars (--ips-x), SCSS vars ($ips-x), quoted names (cssVar('x')) and camelCase JS exports.
 * Not rewritten: nested `vars.a.b` paths; those fail type-checking once the token is removed in the major.
 *
 * Usage: npx -p @ips/design-tokens ips-tokens-codemod <dir> [--dry]
 */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const renames = JSON.parse(await readFile(path.join(here, '..', 'dist', 'json', 'renames.json'), 'utf8'));
const [target = '.', ...flags] = process.argv.slice(2);
const dry = flags.includes('--dry');
const EXT = /\.(css|scss|less|js|jsx|ts|tsx|mjs|cjs|mdx|html)$/;
const SKIP = new Set(['node_modules', 'dist', 'build', '.git', 'storybook-static']);

const camel = (kebab) => kebab.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const rules = Object.entries(renames).flatMap(([from, to]) => [
  [new RegExp(`--ips-${esc(from)}(?![\\w-])`, 'g'), `--ips-${to}`],
  [new RegExp(`\\$ips-${esc(from)}(?![\\w-])`, 'g'), `$ips-${to}`],
  [new RegExp(`(['"\`])${esc(from)}\\1`, 'g'), `$1${to}$1`],
  [new RegExp(`\\b${camel(from)}\\b`, 'g'), camel(to)],
]);

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (EXT.test(e.name)) yield p;
  }
}

let files = 0;
let edits = 0;
for await (const file of walk(path.resolve(target))) {
  const src = await readFile(file, 'utf8');
  let out = src;
  for (const [re, rep] of rules) {
    edits += out.match(re)?.length ?? 0;
    out = out.replace(re, rep);
  }
  if (out !== src) {
    files++;
    if (!dry) await writeFile(file, out);
    console.log(`${dry ? '[dry] ' : ''}updated ${path.relative(process.cwd(), file)}`);
  }
}
console.log(`✔ ${edits} replacement(s) in ${files} file(s)${dry ? ' (dry run)' : ''}`);
