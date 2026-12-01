#!/usr/bin/env node
/**
 * Lists every package in package-lock.json as name@version, one per line, into all-packages-unique.txt.
 * Same output format as ui-library's generate-pkg-list.mjs, so the same
 * download-all-packages.ps1 (internet side) and publish-to-registry.ps1 (closed network) work for this repo.
 * Unlike generate-pkg-list.mjs it keeps every version of a package (nested copies included).
 *
 *   npm run list-packages                                   -> all-packages-unique.txt (everything)
 *   npm run list-packages -- --skip <other.txt>             -> only packages NOT already in <other.txt>
 *                                                              (e.g. the list you already moved for ui-library)
 * Workspace packages (@ips/*, the examples) are left out: they are built here, not downloaded.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const skipFile = args.includes('--skip') ? args[args.indexOf('--skip') + 1] : undefined;

const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
const pkgs = new Set();
for (const [key, entry] of Object.entries(lock.packages ?? {})) {
  if (!key.includes('node_modules/') || entry.link || !entry.version) continue;
  const name = entry.name ?? key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
  pkgs.add(`${name}@${entry.version}`);
}

let list = [...pkgs].sort((a, b) => a.localeCompare(b));
if (skipFile) {
  const have = new Set(readFileSync(skipFile, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  list = list.filter((p) => !have.has(p));
}
writeFileSync('all-packages-unique.txt', list.join('\n') + '\n');
console.log(`Written ${list.length} packages to all-packages-unique.txt${skipFile ? ` (skipped those in ${skipFile})` : ''}`);
