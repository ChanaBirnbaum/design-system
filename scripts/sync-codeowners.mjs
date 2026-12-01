#!/usr/bin/env node
/**
 * Applies .azuredevops/CODEOWNERS as "Automatically included reviewers" (required) policies on main.
 * Idempotent: policies it created earlier are recognised by their message prefix and replaced.
 *
 *   AZDO_ORG=ips AZDO_PROJECT=Frontend AZDO_REPO_ID=<guid> AZDO_TOKEN=<PAT with Code(read)+Project&Team(read)+Policy(read&write)> \
 *     node scripts/sync-codeowners.mjs [--apply]
 * Without --apply it prints the plan only.
 */
import { readFile } from 'node:fs/promises';

const REQUIRED_REVIEWERS_POLICY = 'fd2167ab-b0be-447a-8ec8-39368250530e';
const TAG = '[CODEOWNERS]';
const { AZDO_ORG, AZDO_PROJECT, AZDO_REPO_ID, AZDO_TOKEN } = process.env;
const apply = process.argv.includes('--apply');
const auth = { Authorization: `Basic ${Buffer.from(`:${AZDO_TOKEN}`).toString('base64')}`, 'Content-Type': 'application/json' };

const rules = (await readFile('.azuredevops/CODEOWNERS', 'utf8'))
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => ({ path: l.split(/\s+/)[0], groups: [...l.matchAll(/\[[^\]]+\]\\[^[]+/g)].map((m) => m[0].trim()) }));

async function call(method, url, body) {
  const res = await fetch(url, { method, headers: auth, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

const idCache = new Map();
async function groupId(name) {
  if (!idCache.has(name)) {
    const url = `https://vssps.dev.azure.com/${AZDO_ORG}/_apis/identities?searchFilter=General&filterValue=${encodeURIComponent(name)}&api-version=7.1`;
    const found = (await call('GET', url)).value?.[0];
    if (!found) throw new Error(`group not found: ${name}`);
    idCache.set(name, found.id);
  }
  return idCache.get(name);
}

const policiesUrl = `https://dev.azure.com/${AZDO_ORG}/${encodeURIComponent(AZDO_PROJECT)}/_apis/policy/configurations`;
const plan = rules.flatMap(({ path, groups }) =>
  groups.map((group) => ({ path, group, message: `${TAG} ${group} owns ${path}` })),
);
console.table(plan);
if (!apply) process.exit(0);

const existing = (await call('GET', `${policiesUrl}?policyType=${REQUIRED_REVIEWERS_POLICY}&api-version=7.1`)).value.filter(
  (p) => p.settings?.message?.startsWith(TAG) && p.settings.scope.some((s) => s.repositoryId === AZDO_REPO_ID),
);
for (const p of existing) await call('DELETE', `${policiesUrl}/${p.id}?api-version=7.1`);

for (const { path, group, message } of plan) {
  await call('POST', `${policiesUrl}?api-version=7.1`, {
    isEnabled: true,
    isBlocking: true,
    type: { id: REQUIRED_REVIEWERS_POLICY },
    settings: {
      requiredReviewerIds: [await groupId(group)],
      minimumApproverCount: 1,
      creatorVoteCounts: false,
      filenamePatterns: [path],
      message,
      scope: [{ repositoryId: AZDO_REPO_ID, refName: 'refs/heads/main', matchKind: 'exact' }],
    },
  });
}
console.log(`✔ replaced ${existing.length} and created ${plan.length} reviewer policies`);
