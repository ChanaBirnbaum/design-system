// `npm run tokens -- …` on a throw-away copy of the package, so the real tokens/ is never touched.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let dir;
const tokens = (...args) => execFileSync('node', ['scripts/tokens.mjs', ...args], { cwd: dir, stdio: 'pipe', encoding: 'utf8' });
const tokensFails = (...args) => {
  try {
    tokens(...args);
  } catch (e) {
    return e.stderr + e.stdout;
  }
  throw new Error(`npm run tokens -- ${args.join(' ')} should have failed`);
};
const source = async (f) => JSON.parse(await readFile(path.join(dir, 'tokens', f), 'utf8'));
const built = async () => JSON.parse(await readFile(path.join(dir, 'dist/json/tokens.json'), 'utf8')).tokens;

beforeAll(async () => {
  // Inside the package, so imports resolve through its node_modules and the hoisted root node_modules.
  dir = await mkdtemp(path.join(pkg, '.tmp-cli-'));
  for (const d of ['build', 'scripts', 'tokens', 'config', 'package.json']) await cp(path.join(pkg, d), path.join(dir, d), { recursive: true });
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe('npm run tokens', () => {
  it('find: by name and by hex value', () => {
    expect(tokens('find', 'brand-primary')).toContain('color.brand.primary');
    const hex = tokens('find', '#1a5dc4');
    expect(hex).toContain('chart.mono.5');
    expect(hex).toContain('button.primary.bg-hover');
  });

  it('add: a per-theme semantic color lands in its group, is validated and built', async () => {
    const out = tokens('add', 'color.feedback.highlight-subtle', '{palette.secondary.50}', '--dark', '{palette.secondary.75}', '--description', 'Row highlight');
    expect(out).toContain('var(--ips-color-feedback-highlight-subtle)');
    expect((await source('semantic/color.json')).color.feedback['highlight-subtle']).toEqual({
      $value: { light: '{palette.secondary.50}', dark: '{palette.secondary.75}' },
      $description: 'Row highlight',
    });
    const t = (await built()).find((x) => x.name === 'color-feedback-highlight-subtle');
    expect(t.values).toEqual({ light: '#f0f6fd', dark: '#172c49' });
  });

  it('add: a new group in a new file (breakpoints) flows into CSS, MUI, Tailwind and SCSS', async () => {
    tokens('add', 'breakpoint.sm', '600px', '--file', 'core/layout', '--description', 'Not in Figma');
    tokens('add', 'breakpoint.md', '900px');
    const { ipsMuiThemeOptions } = await import(`${path.join(dir, 'dist/mui/index.js')}?t=${Date.now()}`);
    expect(ipsMuiThemeOptions.breakpoints.values).toEqual({ sm: 600, md: 900 });
    expect(await readFile(path.join(dir, 'dist/tailwind/theme.css'), 'utf8')).toContain('--breakpoint-md: 900px;');
    expect(await readFile(path.join(dir, 'dist/scss/_index.scss'), 'utf8')).toContain('@mixin ips-up($bp)');
  });

  it('set: changes a value; a per-theme token needs --dark (or --dark same)', async () => {
    tokens('set', 'button.radius', '{radius.lg}');
    expect((await built()).find((x) => x.name === 'button-radius').values.light).toBe('12px');
    expect(tokensFails('set', 'theme.text.primary', '{palette.primary.dark}')).toContain('Pass --dark');
    tokens('set', 'theme.text.primary', '{palette.primary.dark}', '--dark', 'same');
    expect((await source('semantic/theme.json')).theme.text.primary.$value).toBe('{palette.primary.dark}');
  });

  it('rename: moves the token and keeps the old name as a deprecated alias', async () => {
    tokens('rename', 'palette.primary.orenge', 'palette.primary.orange');
    const p = (await source('core/palette.json')).palette.primary;
    expect(p.orange.$value).toBe('#ff6232');
    expect(p.orenge.$extensions['com.ips.deprecated']).toMatchObject({ replacement: 'palette.primary.orange', removeIn: '2.0.0' });
    expect(JSON.parse(await readFile(path.join(dir, 'dist/json/renames.json'), 'utf8'))).toMatchObject({ 'palette-primary-orenge': 'palette-primary-orange' });
  });

  it('refuses invalid changes and leaves the files untouched', async () => {
    const before = await readFile(path.join(dir, 'tokens/semantic/color.json'), 'utf8');
    expect(tokensFails('add', 'color.brand.extra', '#ff0000')).toContain('must alias a core color');
    expect(tokensFails('add', 'color.brand.extra', '{palette.does-not-exist}')).toContain('does not exist');
    expect(tokensFails('add', 'color.brand.Extra', '{palette.grey.50}')).toContain('kebab-case');
    expect(tokensFails('add', 'color.brand.primary', '{palette.grey.50}')).toContain('already exists');
    expect(tokensFails('add', 'nothing.here', '4px')).toContain('--file');
    expect(await readFile(path.join(dir, 'tokens/semantic/color.json'), 'utf8')).toBe(before);
  });

  it('validation catches hand edits: alias cycles, layer direction, broken per-theme values', async () => {
    const file = path.join(dir, 'tokens/semantic/color.json');
    const original = await readFile(file, 'utf8');
    const json = JSON.parse(original);
    json.color.loop = { a: { $value: '{color.loop.b}' }, b: { $value: '{color.loop.a}' } };
    json.color.up = { $value: '{button.primary.bg}' };
    json.color.half = { $value: { light: '{palette.grey.50}' } };
    await writeFile(file, JSON.stringify(json));
    let out = '';
    try {
      execFileSync('node', ['scripts/validate-tokens.mjs'], { cwd: dir, stdio: 'pipe', encoding: 'utf8' });
    } catch (e) {
      out = e.stderr;
    }
    expect(out).toContain('alias cycle');
    expect(out).toContain('a semantic token cannot alias a component token');
    expect(out).toContain('needs exactly "light" and "dark"');
    await writeFile(file, original);
  });

  it('remove: deletes a token (and empty groups)', async () => {
    tokens('remove', 'breakpoint.sm');
    tokens('remove', 'breakpoint.md');
    await expect(readFile(path.join(dir, 'tokens/core/layout.json'), 'utf8')).resolves.toBe('{}\n');
  });
});
