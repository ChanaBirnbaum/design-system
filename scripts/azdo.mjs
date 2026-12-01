#!/usr/bin/env node
/**
 * Minimal Azure DevOps REST helper for pipelines (no az CLI extension needed).
 * Auth: $(System.AccessToken) of the Build Service identity, passed as SYSTEM_ACCESSTOKEN.
 *
 *   node scripts/azdo.mjs upsert-pr --source tokens/x --target main --title "..." --body-file report.md [--draft]
 *   node scripts/azdo.mjs comment   --pr 123 --body-file report.md
 */
import { readFile } from 'node:fs/promises';

const env = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`missing env ${k}`);
  return v;
};
const [cmd, ...rest] = process.argv.slice(2);
const opt = (name) => {
  const i = rest.indexOf(`--${name}`);
  return i === -1 ? undefined : rest[i + 1];
};

const base = `${env('SYSTEM_COLLECTIONURI')}${encodeURIComponent(env('SYSTEM_TEAMPROJECT'))}/_apis/git/repositories/${env('BUILD_REPOSITORY_ID')}`;
const headers = { Authorization: `Bearer ${env('SYSTEM_ACCESSTOKEN')}`, 'Content-Type': 'application/json' };
const API = 'api-version=7.1';

async function call(method, url, body) {
  const res = await fetch(url, { method, headers, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

const ref = (b) => (b.startsWith('refs/') ? b : `refs/heads/${b}`);
const bodyText = async () => {
  const f = opt('body-file');
  const text = f ? await readFile(f, 'utf8') : opt('body') ?? '';
  return text.length > 3900 ? `${text.slice(0, 3900)}\n\n…(truncated, see pipeline artifacts)` : text; // ADO limit: 4000 chars
};

if (cmd === 'upsert-pr') {
  const source = ref(opt('source'));
  const target = ref(opt('target') ?? 'main');
  const description = await bodyText();
  const q = `searchCriteria.sourceRefName=${encodeURIComponent(source)}&searchCriteria.targetRefName=${encodeURIComponent(target)}&searchCriteria.status=active`;
  const existing = (await call('GET', `${base}/pullrequests?${q}&${API}`)).value[0];
  if (existing) {
    await call('PATCH', `${base}/pullrequests/${existing.pullRequestId}?${API}`, { title: opt('title'), description });
    console.log(`updated PR !${existing.pullRequestId}`);
    console.log(`##vso[task.setvariable variable=PR_ID]${existing.pullRequestId}`);
  } else {
    const pr = await call('POST', `${base}/pullrequests?${API}`, {
      sourceRefName: source,
      targetRefName: target,
      title: opt('title'),
      description,
      isDraft: rest.includes('--draft'),
      labels: [{ name: 'design-tokens' }],
    });
    console.log(`created PR !${pr.pullRequestId}`);
    console.log(`##vso[task.setvariable variable=PR_ID]${pr.pullRequestId}`);
  }
} else if (cmd === 'comment') {
  await call('POST', `${base}/pullrequests/${opt('pr')}/threads?${API}`, {
    comments: [{ parentCommentId: 0, content: await bodyText(), commentType: 1 }],
    status: 'active',
  });
  console.log(`commented on PR !${opt('pr')}`);
} else {
  console.error('usage: azdo.mjs upsert-pr|comment …');
  process.exit(2);
}
