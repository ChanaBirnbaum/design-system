#!/usr/bin/env node
/**
 * Compares the freshly built dist/json/tokens.json with the last published version and
 * enforces the semver policy (chapter 10):
 *   removed / renamed / type change           -> major
 *   added / newly deprecated                  -> minor
 *   value change (same name, same type)       -> patch
 * Fails when the pending changesets declare a smaller bump than required.
 *
 * Usage: node scripts/diff-tokens.mjs [--base path/to/tokens.json] [--report report.md] [--no-enforce]
 */
import { readFile, readdir, writeFile, mkdtemp } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(root, '..', '..');
const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const PKG = '@ips/design-tokens';
const RANK = { none: 0, patch: 1, minor: 2, major: 3 };

async function loadBase() {
  const explicit = arg('--base');
  if (explicit) return JSON.parse(await readFile(explicit, 'utf8'));
  const dir = await mkdtemp(path.join(tmpdir(), 'ips-tokens-'));
  try {
    // Uses the registry npm is configured with (the organisation feed).
    const tgz = execFileSync('npm', ['pack', `${PKG}@latest`, '--pack-destination', dir, '--silent'], { cwd: root, encoding: 'utf8' }).trim();
    execFileSync('tar', ['-xzf', path.join(dir, tgz), '-C', dir]);
    return JSON.parse(await readFile(path.join(dir, 'package', 'dist', 'json', 'tokens.json'), 'utf8'));
  } catch {
    console.warn(`⚠ no published ${PKG} found; treating this as the first release.`);
    return { version: '0.0.0', tokens: [] };
  }
}

async function declaredBump() {
  const dir = path.join(repoRoot, '.changeset');
  let max = 'none';
  for (const f of (await readdir(dir)).filter((f) => f.endsWith('.md'))) {
    const text = await readFile(path.join(dir, f), 'utf8');
    const front = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
    const m = front.match(new RegExp(`["']?${PKG.replace('/', '\\/')}["']?\\s*:\\s*(major|minor|patch)`));
    if (m && RANK[m[1]] > RANK[max]) max = m[1];
  }
  return max;
}

const base = await loadBase();
const next = JSON.parse(await readFile(path.join(root, 'dist', 'json', 'tokens.json'), 'utf8'));
const before = new Map(base.tokens.map((t) => [t.name, t]));
const after = new Map(next.tokens.map((t) => [t.name, t]));

const changes = { major: [], minor: [], patch: [] };
for (const [name, old] of before) {
  const now = after.get(name);
  if (!now) changes.major.push(`removed \`${name}\``);
  else if (now.type !== old.type) changes.major.push(`type of \`${name}\` changed ${old.type} → ${now.type}`);
  else {
    if (JSON.stringify(now.values) !== JSON.stringify(old.values)) {
      changes.patch.push(`value of \`${name}\`: ${JSON.stringify(old.values)} → ${JSON.stringify(now.values)}`);
    }
    if (now.deprecated && !old.deprecated) changes.minor.push(`deprecated \`${name}\` → use \`${now.deprecated.replacement}\``);
  }
}
for (const name of after.keys()) if (!before.has(name)) changes.minor.push(`added \`${name}\``);

const required = changes.major.length ? 'major' : changes.minor.length ? 'minor' : changes.patch.length ? 'patch' : 'none';
const declared = await declaredBump();

const report = [
  `## Design tokens diff (${base.version} → working tree)`,
  `Required bump: **${required}** · declared in .changeset: **${declared}**`,
  ...['major', 'minor', 'patch'].flatMap((k) =>
    changes[k].length ? [`\n### ${k} (${changes[k].length})`, ...changes[k].map((c) => `- ${c}`)] : [],
  ),
].join('\n');

console.log(report);
if (arg('--report')) await writeFile(arg('--report'), report + '\n');

// Nothing published yet: the first release goes out as the version in package.json, no changeset needed.
const firstRelease = base.version === '0.0.0';
if (!args.includes('--no-enforce') && !firstRelease && RANK[declared] < RANK[required]) {
  console.error(`\n✖ Token changes require a "${required}" changeset for ${PKG}, found "${declared}". Run: npm run changeset`);
  process.exit(1);
}
