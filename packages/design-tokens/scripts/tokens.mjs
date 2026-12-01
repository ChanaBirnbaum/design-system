#!/usr/bin/env node
/**
 * npm run tokens -- <command>  —  find, add, change, rename and remove design tokens without hand-editing JSON.
 * Every change is validated before it is saved; nothing is written if a rule fails.
 */
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { listSourceFiles, readSource, writeSource, isToken, isThemed, root, LAYERS } from '../build/source.mjs';
import { validate } from './validate-tokens.mjs';

const HELP = `
npm run tokens -- <command>

  find <text | #hex>                       search names and values (light + dark)
  show <token.path>                        everything about one token
  add <token.path> <value> [options]       new token
  set <token.path> <value> [options]       change a token's value (or --description only)
  rename <old.path> <new.path>             move a token; the old name stays as a deprecated alias
  remove <token.path>                      delete a token (breaking: major version)

options
  --dark <value>        different value in dark mode (the first value is light)
  --type <type>         color | dimension | number | fontWeight | fontFamily | shadow …
                        (usually inferred from the group or the value)
  --description <text>  why the token exists / where it is used
  --file <layer/name>   file for a new group, e.g. core/layout  (core | semantic | component)

values
  #00033d   16px   1.5rem   400   {palette.primary.light}  (alias = another token's name in braces)

examples
  npm run tokens -- find 006aff
  npm run tokens -- add color.feedback.highlight-subtle "{palette.secondary.50}" --dark "{palette.secondary.75}"
  npm run tokens -- add palette.status.blocked-base "#b42318" --dark "#f97066"
  npm run tokens -- add spacing.12 48px
  npm run tokens -- add breakpoint.md 900px --file core/layout --description "Not in Figma"
  npm run tokens -- set button.radius "{radius.lg}"
  npm run tokens -- rename palette.primary.orenge palette.primary.orange
`;

// ---------- args ----------
const [cmd, ...rest] = process.argv.slice(2);
const opts = {};
const pos = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) opts[rest[i].slice(2)] = rest[i + 1]?.startsWith('--') || rest[i + 1] === undefined ? true : rest[++i];
  else pos.push(rest[i]);
}
const fail = (msg) => {
  console.error(`✖ ${msg}`);
  process.exit(1);
};

// ---------- source helpers ----------
async function loadAll() {
  const files = new Map();
  for (const f of await listSourceFiles()) files.set(f, await readSource(f));
  return files;
}
const getIn = (obj, parts) => parts.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);
function findToken(files, p) {
  const parts = p.split('.');
  for (const [file, json] of files) {
    const node = getIn(json, parts);
    if (isToken(node)) return { file, json, node, parts };
  }
  return null;
}
/** The file holding the deepest existing group of `p` (so a new token lands next to its siblings). */
function findGroupFile(files, p) {
  const parts = p.split('.');
  for (let i = parts.length - 1; i >= 1; i--) {
    for (const [file, json] of files) {
      const node = getIn(json, parts.slice(0, i));
      if (node && typeof node === 'object' && !isToken(node)) return { file, depth: i };
    }
  }
  return null;
}
function inheritedType(json, parts) {
  let t;
  let o = json;
  for (const k of parts) {
    if (!o || typeof o !== 'object') break;
    if (o.$type) t = o.$type;
    o = o[k];
  }
  return o?.$type ?? t;
}
function parseValue(raw, type) {
  if (raw === undefined) return undefined;
  if ((type === 'number' || type === 'fontWeight') && /^-?\d*\.?\d+$/.test(raw)) return Number(raw);
  if (type === 'color' && /^#/.test(raw)) return raw.toLowerCase();
  if (type === 'fontFamily' && raw.includes(',')) return raw.split(',').map((s) => s.trim().replace(/^["']|["']$/g, ''));
  return raw;
}
function inferType(files, raw) {
  const m = typeof raw === 'string' && raw.match(/^\{(.+)\}$/);
  if (m) {
    const target = findToken(files, m[1]);
    return target ? inheritedType(target.json, target.parts) : undefined;
  }
  if (/^#[0-9a-f]{3,8}$/i.test(raw)) return 'color';
  if (/^-?\d*\.?\d+(px|rem|em)$/.test(raw)) return 'dimension';
  if (/^\d{3}$/.test(raw) && Number(raw) % 100 === 0) return 'fontWeight';
  if (/^-?\d*\.?\d+$/.test(raw)) return 'number';
  return undefined;
}
const value = (light, dark, type) => {
  const l = parseValue(light, type);
  const d = parseValue(dark, type);
  return d === undefined || JSON.stringify(d) === JSON.stringify(l) ? l : { light: l, dark: d };
};

/** Validate the edited files in memory (by writing a temp copy), then save. */
async function saveIfValid(files, changed, summary, showPath) {
  const { mkdtemp, cp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const tmp = await mkdtemp(path.join(tmpdir(), 'ips-tokens-'));
  await cp(path.join(root, 'tokens'), tmp, { recursive: true });
  for (const f of changed) await writeSource(f, files.get(f), tmp);
  for (const f of await listSourceFiles(tmp)) if (!files.has(f)) await rm(path.join(tmp, f));
  const { errors } = await validate({ dir: tmp });
  await rm(tmp, { recursive: true, force: true });
  if (errors.length) fail(`not saved, ${errors.length} problem(s):\n  - ${errors.join('\n  - ')}`);
  for (const f of changed) await writeSource(f, files.get(f));
  console.log(`✔ ${summary}`);
  if (showPath) return show(showPath, { rebuild: true, next: true });
  execFileSync('node', ['build/build.mjs'], { cwd: root, stdio: 'pipe' });
}

async function show(p, { rebuild = false, next = false } = {}) {
  if (rebuild) execFileSync('node', ['build/build.mjs'], { cwd: root, stdio: 'pipe' });
  const { tokens } = JSON.parse(await readFile(path.join(root, 'dist/json/tokens.json'), 'utf8'));
  const t = tokens.find((x) => x.path.join('.') === p);
  if (!t) return;
  const fmt = (v) => (typeof v === 'object' ? JSON.stringify(v) : String(v));
  console.log(
    [
      `  token   ${p}`,
      `  CSS     var(${t.cssVar})`,
      `  JS      ${t.js}   (import { ${t.js} } from '@ips/design-tokens')`,
      `  SCSS    $ips-${t.name}`,
      t.themeDependent ? `  light   ${fmt(t.values.light)}\n  dark    ${fmt(t.values.dark)}` : `  value   ${fmt(t.values.light)}`,
      t.description ? `  about   ${t.description}` : '',
      t.deprecated ? `  ⚠ deprecated → ${t.deprecated.replacement}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  );
  if (next) console.log('\nNext: npm run build && npm test, then `npm run changeset` to describe the change.');
}

// ---------- commands ----------
if (!cmd || cmd === 'help' || opts.help) {
  console.log(HELP);
  process.exit(0);
}

if (cmd === 'find') {
  const q = (pos[0] ?? '').toLowerCase().replace(/^#/, '');
  if (!q) fail('usage: npm run tokens -- find <text | #hex>');
  execFileSync('node', ['build/build.mjs'], { cwd: root, stdio: 'pipe' });
  const { tokens } = JSON.parse(await readFile(path.join(root, 'dist/json/tokens.json'), 'utf8'));
  const hits = tokens.filter((t) => t.path.join('.').includes(q) || t.name.includes(q) || t.js.toLowerCase().includes(q) || Object.values(t.values).some((v) => JSON.stringify(v).toLowerCase().includes(q)));
  const RANK = { color: 0, theme: 1, palette: 2, chart: 3 };
  hits.sort((a, b) => (RANK[a.path[0]] ?? 4) - (RANK[b.path[0]] ?? 4));
  if (!hits.length) console.log(`No token matches "${pos[0]}".`);
  for (const t of hits.slice(0, 60)) {
    const v = t.themeDependent ? `${JSON.stringify(t.values.light)} / ${JSON.stringify(t.values.dark)} (dark)` : JSON.stringify(t.values.light);
    console.log(`${t.path.join('.').padEnd(44)} ${v}`);
  }
  if (hits.length > 60) console.log(`… ${hits.length - 60} more, refine the search`);
  process.exit(0);
}

if (cmd === 'show') {
  if (!pos[0]) fail('usage: npm run tokens -- show <token.path>');
  await show(pos[0], { rebuild: true });
  process.exit(0);
}

const files = await loadAll();

if (cmd === 'add') {
  const [p, raw] = pos;
  if (!p || raw === undefined) fail('usage: npm run tokens -- add <token.path> <value> [--dark <value>] [--type <type>] [--description <text>] [--file <layer/name>]');
  if (findToken(files, p)) fail(`${p} already exists. To change it: npm run tokens -- set ${p} <value>`);
  const parts = p.split('.');
  let file;
  if (opts.file) {
    file = `${String(opts.file).replace(/\.json$/, '')}.json`;
    if (!LAYERS.includes(file.split('/')[0])) fail(`--file must start with ${LAYERS.join(' | ')}/`);
  } else {
    const g = findGroupFile(files, p);
    if (!g) fail(`no existing group for "${p}". Say where the new group goes: --file core/<name> (or semantic/…, component/…)`);
    file = g.file;
  }
  const json = files.get(file) ?? {};
  files.set(file, json);
  const type = opts.type ?? inheritedType(json, parts) ?? inferType(files, raw);
  if (!type) fail('could not tell the token type: add --type (color | dimension | number | fontWeight | …)');
  let o = json;
  for (const k of parts.slice(0, -1)) o = o[k] ??= {};
  const leaf = { ...(inheritedType(json, parts) !== type ? { $type: type } : {}), $value: value(raw, opts.dark, type) };
  if (opts.description) leaf.$description = opts.description;
  o[parts.at(-1)] = leaf;
  await saveIfValid(files, [file], `added ${p} to tokens/${file}`, p);
} else if (cmd === 'set') {
  const [p, raw] = pos;
  if (!p) fail('usage: npm run tokens -- set <token.path> <value> [--dark <value>] [--description <text>]');
  const found = findToken(files, p);
  if (!found) fail(`${p} does not exist. To create it: npm run tokens -- add ${p} <value>`);
  const type = found.node.$type ?? inheritedType(found.json, found.parts);
  if (raw !== undefined) {
    const before = found.node.$value;
    if (isThemed(before) && opts.dark === undefined) {
      fail(`${p} has a separate dark value (${JSON.stringify(before.dark)}). Pass --dark <value> too, or --dark same for one value in both themes.`);
    }
    found.node.$value = value(raw, opts.dark === 'same' ? undefined : opts.dark, type);
    console.log(`  was     ${JSON.stringify(before)}`);
  }
  if (opts.description) found.node.$description = opts.description;
  await saveIfValid(files, [found.file], `updated ${p} in tokens/${found.file}`, p);
} else if (cmd === 'rename') {
  const [from, to] = pos;
  if (!from || !to) fail('usage: npm run tokens -- rename <old.path> <new.path>');
  const found = findToken(files, from);
  if (!found) fail(`${from} does not exist`);
  if (findToken(files, to)) fail(`${to} already exists`);
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  const major = Number(pkg.version.split('.')[0]);
  const type = found.node.$type ?? inheritedType(found.json, found.parts);
  // new name: same file unless the target group lives elsewhere
  const g = findGroupFile(files, to);
  const file = opts.file ? `${String(opts.file).replace(/\.json$/, '')}.json` : g?.file ?? found.file;
  const json = files.get(file) ?? {};
  files.set(file, json);
  let o = json;
  const parts = to.split('.');
  for (const k of parts.slice(0, -1)) o = o[k] ??= {};
  const moved = { ...found.node };
  if (inheritedType(json, parts) !== type) moved.$type = type;
  o[parts.at(-1)] = moved;
  // old name: deprecated alias, removed in the next major
  const { $description, ...keep } = found.node;
  Object.keys(found.node).forEach((k) => delete found.node[k]);
  Object.assign(found.node, {
    ...(keep.$type ? { $type: keep.$type } : {}),
    $value: `{${to}}`,
    $description: `Deprecated: use ${to}.`,
    $extensions: { 'com.ips.deprecated': { replacement: to, since: pkg.version, removeIn: `${major + 1}.0.0` } },
  });
  await saveIfValid(files, [...new Set([found.file, file])], `renamed ${from} → ${to} (old name kept as a deprecated alias until ${major + 1}.0.0; consumers: npx ips-tokens-codemod src/)`, to);
} else if (cmd === 'remove') {
  const [p] = pos;
  if (!p) fail('usage: npm run tokens -- remove <token.path>');
  const found = findToken(files, p);
  if (!found) fail(`${p} does not exist`);
  const parent = getIn(found.json, found.parts.slice(0, -1));
  delete parent[found.parts.at(-1)];
  // drop groups that became empty
  for (let i = found.parts.length - 1; i >= 1; i--) {
    const g = getIn(found.json, found.parts.slice(0, i));
    if (g && Object.keys(g).every((k) => k.startsWith('$'))) delete getIn(found.json, found.parts.slice(0, i - 1))[found.parts[i - 1]];
  }
  await saveIfValid(files, [found.file], `removed ${p} from tokens/${found.file}. This is a breaking change: \`npm run changeset\` → major. Prefer \`npm run tokens -- rename\` when there is a replacement.`);
} else fail(`unknown command "${cmd}"\n${HELP}`);
