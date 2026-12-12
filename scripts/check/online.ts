// Online checks: course pages, links between steps, the step 1 reference branches.

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { add, authoredMarkdown } from './content.ts';
import { resetValues, SPEC } from './contract.ts';
import { decode, escapeRegExp, links, scenarioRows } from './markdown.ts';
import { checkReference } from './reference.ts';
import type { Net, Repo, Report } from './types.ts';

const run = promisify(execFile);

export const realNet: Net = {
  async get(url) {
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20_000) });
        const body = await res.text();
        if ((res.status === 429 || res.status >= 500) && attempt < 3) throw new Error(`HTTP ${res.status}`);
        return { status: res.status, body };
      } catch (error) {
        if (attempt >= 3) return { status: 0, body: String(error) };
        await new Promise((r) => setTimeout(r, 2_000 * attempt));
      }
    }
  },
  async heads(repoUrl, branches) {
    // No credential prompt: a missing or private repository fails at once instead of waiting for input.
    // One retry: a network blip should not turn the weekly run red.
    const args = ['ls-remote', '--heads', repoUrl, ...branches.map((b) => `refs/heads/${b}`)];
    const options = { timeout: 30_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } };
    const stdout = await run('git', args, options).then(
      (r) => r.stdout,
      async () => {
        await new Promise((r) => setTimeout(r, 3_000));
        return (await run('git', args, options)).stdout;
      },
    );
    const pairs = stdout.split('\n').filter(Boolean).map((line): [string, string] => {
      const [sha = '', ref = ''] = line.split('\t');
      return [ref.replace(/^refs\/heads\//, ''), sha];
    });
    return new Map(pairs);
  },
};

// Compare and blob links are checked by branch and raw file, links to this repository's workflows by the
// workflow file. Other GitHub pages (Security, Issues) need a login, so for them the repository is checked.
const GITHUB = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/(compare|blob|actions\/workflows)\/([^?#]+?)(?:\/badge\.svg)?|\/[^?#]*)?(?:[?#].*)?$/;

export async function checkUrl(url: string, repo: Repo, net: Net): Promise<string | undefined> {
  const gh = GITHUB.exec(url);
  if (gh) {
    const [, owner = '', name = '', kind, rest = ''] = gh;
    const repoUrl = `https://github.com/${owner}/${name}.git`;
    if (kind === 'compare') {
      const branches = rest.split('...');
      const found = await net.heads(repoUrl, branches);
      const missing = branches.filter((b) => !found.has(b));
      return missing.length ? `${url}: branches ${missing.join(', ')} do not exist` : undefined;
    }
    if (kind === 'blob') {
      const { status } = await net.get(`https://raw.githubusercontent.com/${owner}/${name}/${rest}`);
      return status === 200 ? undefined : `${url}: HTTP ${status}`;
    }
    if (kind === 'actions/workflows' && `${owner}/${name}` === repo.slug)
      return repo.files.includes(`.github/workflows/${rest}`) ? undefined : `${url}: no .github/workflows/${rest} in this repository`;
    await net.heads(repoUrl, []);
    return undefined;
  }
  const [page = url, fragment] = url.split('#');
  let { status, body } = await net.get(page);
  // Course pages are language stubs that forward by <meta http-equiv="refresh"> and keep the fragment.
  for (let hop = 0, at = page; hop < 3 && status === 200; hop++) {
    const next = /<meta\s+http-equiv=["']refresh["']\s+content=["']\d+;\s*url=([^"']+)["']/i.exec(body)?.[1];
    if (!next) break;
    at = new URL(next, at).href;
    ({ status, body } = await net.get(at));
  }
  if (status !== 200) return `${url}: HTTP ${status}`;
  if (fragment && !new RegExp(`id=["']${escapeRegExp(decode(fragment) ?? fragment)}["']`).test(body)) return `${url}: no element #${fragment}`;
  return undefined;
}

/** Online checks; `notes` names the exact reference commits so a red run can be traced after the branches move. */
export async function checkOnline(repo: Repo, net: Net): Promise<{ report: Report; notes: string[] }> {
  const report: Report = new Map();
  const notes: string[] = [];
  const urls = [...new Set(authoredMarkdown(repo).flatMap((f) => links(repo.read(f))).filter((t) => /^https?:/.test(t)))];
  const results = await Promise.all(urls.map((url) => checkUrl(url, repo, net).catch((error: Error) => `${url}: ${error.message}`)));
  // Without the slug a link to this repository's workflow cannot be told from a foreign one, so say so.
  const unknown = repo.slug ? [] : ['this repository is unknown: set GITHUB_REPOSITORY or an origin remote on GitHub'];
  add(report, 'external-links', [...unknown, ...results.filter((r): r is string => r !== undefined)]);

  // Follow the compare link the practice guide shows the learner, so the check and the course point at the same branches.
  const compare = links(repo.read('docs/practice.md')).map((u) => GITHUB.exec(u)).find((m) => m?.[3] === 'compare');
  if (!compare) {
    add(report, 'step1-reference', ['docs/practice.md: the link to the solved step 2 comparison is missing']);
    return { report, notes };
  }
  const [, owner = '', name = '', , range = ''] = compare;
  const [base = '', head = ''] = range.split('...');
  const shas = await net.heads(`https://github.com/${owner}/${name}.git`, [base, head]).catch(() => new Map<string, string>());
  const baseSha = shas.get(base);
  const headSha = shas.get(head);
  if (!baseSha || !headSha) {
    add(report, 'step1-reference', [`${owner}/${name}: branches ${base} or ${head} are not readable`]);
    return { report, notes };
  }
  notes.push(`step1-reference: ${owner}/${name} ${base}@${baseSha}, ${head}@${headSha}`);
  // Read both files at the listed commits, not by branch name, so the two reads cannot straddle a push.
  const raw = (sha: string) => `https://raw.githubusercontent.com/${owner}/${name}/${sha}/${SPEC}`;
  const [step1, step2] = await Promise.all([net.get(raw(baseSha)), net.get(raw(headSha))]);
  const baseline = scenarioRows(repo.read(SPEC));
  add(
    report,
    'step1-reference',
    step1.status === 200 && step2.status === 200
      ? checkReference(baseline, resetValues(baseline), step1.body, step2.body)
      : [`${owner}/${name} ${range}: HTTP ${step1.status} / ${step2.status}`],
  );
  return { report, notes };
}
