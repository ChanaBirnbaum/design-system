#!/usr/bin/env node
/**
 * Rules for the token source (tokens/**.json). Runs in `npm run lint`, in CI and after every
 * `npm run tokens -- add|set|rename|remove`. Prints every problem with its file and token path.
 *
 * Exported as validate() so the CLI can run it on a working copy before saving.
 */
import { pathToFileURL } from 'node:url';
import { listSourceFiles, readSource, isToken, isThemed, sourceDir, LAYERS } from '../build/source.mjs';

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const REF_ANY = /\{([^{}]+)\}/g;
const REF_ONLY = /^\{([^{}]+)\}$/;
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const DIMENSION = /^(0|-?\d*\.?\d+(px|rem|em|%))$/;
const TYPES = new Set(['color', 'dimension', 'number', 'fontWeight', 'fontFamily', 'typography', 'shadow', 'cubicBezier', 'duration', 'string']);
const LAYER_ORDER = { core: 0, semantic: 1, component: 2 };

/** Flatten a source file -> [{ path, file, layer, type, token }] (with inherited $type). */
function flatten(node, ctx, trail = [], inheritedType, out = []) {
  for (const [k, v] of Object.entries(node)) {
    if (k.startsWith('$')) continue;
    const p = [...trail, k];
    if (!NAME.test(k)) ctx.err(ctx.file, p.join('.'), `name segment "${k}" must be lowercase kebab-case (a-z, 0-9, -)`);
    if (!v || typeof v !== 'object') {
      ctx.err(ctx.file, p.join('.'), 'expected a token ({ "$value": … }) or a group ({ … })');
      continue;
    }
    const type = v.$type ?? inheritedType;
    if (isToken(v)) out.push({ path: p.join('.'), file: ctx.file, layer: ctx.layer, type, token: v });
    else flatten(v, ctx, p, type, out);
  }
  return out;
}

const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
const refsIn = (value) => strings(value).flatMap((s) => [...s.matchAll(REF_ANY)].map((m) => m[1]));
const sides = (value) => (isThemed(value) ? [['light', value.light], ['dark', value.dark]] : [['', value]]);

export async function validate({ dir = sourceDir } = {}) {
  const errors = [];
  const err = (file, p, msg) => errors.push(`${file} › ${p}: ${msg}`);

  const files = await listSourceFiles(dir);
  const all = [];
  for (const file of files) {
    const layer = file.split('/')[0];
    if (!LAYERS.includes(layer)) {
      err(file, '', `token files live in ${LAYERS.map((l) => `tokens/${l}/`).join(', ')}`);
      continue;
    }
    let json;
    try {
      json = await readSource(file, dir);
    } catch (e) {
      err(file, '', `invalid JSON: ${e.message}`);
      continue;
    }
    all.push(...flatten(json, { file, layer, err }));
  }

  const byPath = new Map();
  for (const t of all) {
    if (byPath.has(t.path)) err(t.file, t.path, `already defined in ${byPath.get(t.path).file}`);
    else byPath.set(t.path, t);
  }
  // A token path may not also be a group (e.g. "color.text" and "color.text.primary").
  for (const t of all) {
    const parts = t.path.split('.');
    for (let i = 1; i < parts.length; i++) {
      const prefix = parts.slice(0, i).join('.');
      if (byPath.has(prefix)) err(t.file, t.path, `"${prefix}" is a token, so it cannot also be a group`);
    }
  }

  for (const t of all) {
    const { token, type, file, path: p, layer } = t;
    if (!type) err(file, p, 'missing $type (set it on the token or on a parent group)');
    else if (!TYPES.has(type)) err(file, p, `unknown $type "${type}" (allowed: ${[...TYPES].join(', ')})`);

    const v = token.$value;
    if (v && typeof v === 'object' && !Array.isArray(v) && ('light' in v || 'dark' in v) && !isThemed(v)) {
      err(file, p, 'a per-theme value needs exactly "light" and "dark"');
    }

    for (const [side, value] of sides(v)) {
      const where = side ? `${p} (${side})` : p;
      // aliases must exist and point "down" (component -> semantic -> core), never up
      for (const ref of refsIn(value)) {
        const target = byPath.get(ref);
        if (!target) {
          err(file, where, `alias {${ref}} does not exist`);
          continue;
        }
        if (LAYER_ORDER[target.layer] > LAYER_ORDER[layer]) err(file, where, `a ${layer} token cannot alias a ${target.layer} token ({${ref}})`);
        if (target.token.$extensions?.['com.ips.deprecated']) err(file, where, `{${ref}} is deprecated, use {${target.token.$extensions['com.ips.deprecated'].replacement}}`);
      }
      const isRef = typeof value === 'string' && REF_ONLY.test(value);
      if (isRef) continue;
      // literal values must look like their type
      if (type === 'color') {
        if (layer !== 'core') err(file, where, `colors in ${layer}/ must alias a core color (e.g. {palette.grey.300}), got "${value}". New colors go to core/palette.json first.`);
        else if (typeof value !== 'string' || !HEX.test(value)) err(file, where, `color must be hex (#rrggbb or #rrggbbaa), got ${JSON.stringify(value)}`);
      }
      if (type === 'dimension' && !(typeof value === 'string' && DIMENSION.test(value))) err(file, where, `dimension must be like "16px" or "1rem", got ${JSON.stringify(value)}`);
      if ((type === 'number' || type === 'fontWeight') && typeof value !== 'number') err(file, where, `${type} must be a number, got ${JSON.stringify(value)}`);
    }

    const dep = token.$extensions?.['com.ips.deprecated'];
    if (dep) {
      for (const k of ['replacement', 'since', 'removeIn']) if (!dep[k]) err(file, p, `deprecated token needs "${k}"`);
      if (dep.replacement && !byPath.has(dep.replacement)) err(file, p, `replacement {${dep.replacement}} does not exist`);
    }
  }

  // alias cycles
  const visiting = new Set();
  const done = new Set();
  const visit = (p, chain) => {
    if (done.has(p)) return;
    if (visiting.has(p)) {
      const t = byPath.get(p);
      err(t.file, p, `alias cycle: ${[...chain, p].join(' → ')}`);
      return;
    }
    visiting.add(p);
    for (const ref of refsIn(byPath.get(p)?.token.$value)) if (byPath.has(ref)) visit(ref, [...chain, p]);
    visiting.delete(p);
    done.add(p);
  };
  for (const p of byPath.keys()) visit(p, []);

  return { errors, count: all.length, files: files.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { errors, count, files } = await validate();
  if (errors.length) {
    console.error(`✖ ${errors.length} problem(s) in tokens/:\n  - ${errors.join('\n  - ')}`);
    process.exit(1);
  }
  console.log(`✔ ${count} tokens in ${files} files pass all rules`);
}
