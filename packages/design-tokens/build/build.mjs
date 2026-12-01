#!/usr/bin/env node
/**
 * Build pipeline for @ips/design-tokens.
 *   1. compile(): tokens/ (developer source, light/dark side by side) -> .tokens/ per-theme sets
 *   2. Style Dictionary resolves + transforms each theme (light, dark).
 *   3. generate.mjs aggregates both themes into JS/TS, MUI, Tailwind, SCSS and docs JSON.
 */
import { readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import StyleDictionary from 'style-dictionary';
import { register, getTransforms, permutateThemes } from '@tokens-studio/sd-transforms';
import { transforms, filters } from './transforms.mjs';
import { formats } from './formats.mjs';
import { generate } from './generate.mjs';
import { compile, compiledDir } from './source.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tokensDir = compiledDir;
await compile();
const dist = path.join(root, 'dist');

await register(StyleDictionary, { platform: 'css', withSDBuiltins: false });
for (const [name, t] of Object.entries(transforms)) StyleDictionary.registerTransform({ name, ...t });
for (const [name, filter] of Object.entries(filters)) StyleDictionary.registerFilter({ name, filter });
for (const [name, format] of Object.entries(formats)) StyleDictionary.registerFormat({ name, format });

const TRANSFORMS = [
  ...getTransforms({ platform: 'css' }),
  'name/kebab',
  'ips/size/rem',
  'ips/fontFamily/css',
  'ips/typography/object',
  'ips/shadow/css',
  'ips/cubicBezier/css',
  'ips/color/normalize',
  'ips/fontWeight/number',
];

const themesFile = JSON.parse(await readFile(path.join(tokensDir, '$themes.json'), 'utf8'));
// (compiled by compile() above)
const permutations = permutateThemes(themesFile, { separator: '-' });

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

for (const [theme] of Object.entries(permutations)) {
  const def = themesFile.find((t) => t.name === theme);
  const setFile = (set) => path.join(tokensDir, `${set}.json`);
  const sourceSets = Object.entries(def.selectedTokenSets).filter(([, s]) => s === 'source').map(([n]) => setFile(n));
  const enabledSets = Object.entries(def.selectedTokenSets).filter(([, s]) => s === 'enabled').map(([n]) => setFile(n));

  const sd = new StyleDictionary({
    include: sourceSets, // resolvable, never emitted (private primitives)
    source: enabledSets,
    preprocessors: ['tokens-studio'],
    usesDtcg: true,
    log: { verbosity: 'default', warnings: 'error', errors: { brokenReferences: 'throw' } },
    platforms: {
      ips: {
        transforms: TRANSFORMS,
        buildPath: `${dist}/`,
        files: [
          theme === 'light'
            ? { destination: 'css/light.css', format: 'ips/css/theme', filter: 'ips/public', options: { mode: 'base', theme } }
            : { destination: 'css/dark.css', format: 'ips/css/theme', filter: 'ips/public', options: { mode: 'dark', theme } },
          ...(theme === 'dark'
            ? [{ destination: 'css/auto-dark.css', format: 'ips/css/theme', filter: 'ips/public', options: { mode: 'auto', theme } }]
            : []),
          { destination: `json/${theme}.flat.json`, format: 'ips/json/flat', filter: 'ips/public' },
        ],
      },
    },
  });
  await sd.buildAllPlatforms();
}

const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
await generate({ dist, version: pkg.version });
await writeFile(path.join(dist, 'BUILD_INFO.json'), JSON.stringify({ version: pkg.version }, null, 2));
console.log(`✔ @ips/design-tokens ${pkg.version} built to dist/`);
