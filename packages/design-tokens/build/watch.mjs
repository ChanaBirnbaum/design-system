#!/usr/bin/env node
/**
 * npm run tokens:watch — validate + rebuild dist/ whenever a file in tokens/ changes.
 * Pair with ui-library's `IPS_TOKENS_DIR=… npm run storybook` to see every change live.
 */
import { watch } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { root, sourceDir } from './source.mjs';

let timer;
const run = () => {
  const t0 = Date.now();
  const lint = spawnSync('node', ['scripts/validate-tokens.mjs'], { cwd: root, encoding: 'utf8' });
  if (lint.status !== 0) return console.error(lint.stderr.trim());
  const build = spawnSync('node', ['build/build.mjs'], { cwd: root, encoding: 'utf8' });
  if (build.status !== 0) return console.error(build.stderr.trim() || build.stdout.trim());
  console.log(`✔ rebuilt in ${Date.now() - t0}ms  ${new Date().toLocaleTimeString()}`);
};
run();
watch(sourceDir, { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(run, 150);
});
console.log('watching tokens/ …');
