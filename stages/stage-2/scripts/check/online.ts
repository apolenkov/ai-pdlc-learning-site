// Online checks: course pages, links between steps, the step 1 reference branches.

import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { authoredMarkdown } from "./content.ts";
import { resetValues, SPEC } from "./contract.ts";
import { decode, escapeRegExp, links, scenarioRows } from "./markdown.ts";
import { checkReference } from "./reference.ts";
import type { Net, Repo, Report } from "./types.ts";

const run = promisify(execFile);

const HTTP_OK = 200;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR = 500;
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY_MS = 2_000;
const FAILED_REQUEST_RETRY_DELAY_MS = 3_000;
const MAX_REDIRECT_HOPS = 3;

interface NetResponse {
  readonly status: number;
  readonly body: string;
}

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const getResponse = async (url: string): Promise<NetResponse> => {
  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const body = await response.text();
  return { status: response.status, body };
};

const retryableStatus = (status: number): boolean =>
  status === HTTP_TOO_MANY_REQUESTS || status >= HTTP_SERVER_ERROR;

const getWithRetry = async (url: string, attempt: number): Promise<NetResponse> => {
  try {
    const response = await getResponse(url);
    if (retryableStatus(response.status) && attempt < MAX_RETRY_ATTEMPTS)
      throw new Error(`HTTP ${String(response.status)}`);
    return response;
  } catch (error) {
    if (attempt >= MAX_RETRY_ATTEMPTS) return { status: 0, body: String(error) };
    await delay(RETRY_DELAY_MS * attempt);
    return getWithRetry(url, attempt + 1);
  }
};

export const realNet: Net = {
  get: (url: string): Promise<NetResponse> => getWithRetry(url, 1),
  heads: async (repoUrl: string, branches: string[]): Promise<Map<string, string>> => {
    // No credential prompt: a missing or private repository fails at once instead of waiting for input.
    // One retry: a network blip should not turn the manual run red.
    const args = [
      "ls-remote",
      "--heads",
      repoUrl,
      ...branches.map((branch) => `refs/heads/${branch}`),
    ];
    const options = { timeout: 30_000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } };
    const stdout = await run("git", args, options).then(
      (result) => result.stdout,
      async () => {
        await delay(FAILED_REQUEST_RETRY_DELAY_MS);
        return (await run("git", args, options)).stdout;
      },
    );
    const pairs = stdout
      .split("\n")
      .filter(Boolean)
      .map((line): [string, string] => {
        const [sha = "", ref = ""] = line.split("\t");
        return [ref.replace(/^refs\/heads\//, ""), sha];
      });
    return new Map(pairs);
  },
};

// Compare and blob links are checked by branch and raw file, links to this repository's workflows by the
// workflow file. Other GitHub pages (Security, Issues) need a login, so for them the repository is checked.
const GITHUB =
  /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/(compare|blob|actions\/workflows)\/([^?#]+?)(?:\/badge\.svg)?|\/[^?#]*)?(?:[?#].*)?$/;

interface GitHubLink {
  readonly url: string;
  readonly owner: string;
  readonly name: string;
  readonly kind: string | undefined;
  readonly rest: string;
  readonly repoUrl: string;
}

const githubLink = (url: string, match: RegExpExecArray): GitHubLink => {
  const [, owner = "", name = "", kind, rest = ""] = match;
  return { url, owner, name, kind, rest, repoUrl: `https://github.com/${owner}/${name}.git` };
};

const compareProblem = async (link: GitHubLink, net: Net): Promise<string | undefined> => {
  const branches = link.rest.split("...");
  const found = await net.heads(link.repoUrl, branches);
  const missing = branches.filter((branch) => !found.has(branch));
  return missing.length > 0
    ? `${link.url}: branches ${missing.join(", ")} do not exist`
    : undefined;
};

const blobProblem = async (link: GitHubLink, net: Net): Promise<string | undefined> => {
  const { status } = await net.get(
    `https://raw.githubusercontent.com/${link.owner}/${link.name}/${link.rest}`,
  );
  return status === HTTP_OK ? undefined : `${link.url}: HTTP ${String(status)}`;
};

const isOwnWorkflowLink = (link: GitHubLink, repo: Repo): boolean =>
  link.kind === "actions/workflows" && `${link.owner}/${link.name}` === repo.slug;

const workflowProblem = (link: GitHubLink, repo: Repo): string | undefined =>
  repo.files.includes(`.github/workflows/${link.rest}`)
    ? undefined
    : `${link.url}: no .github/workflows/${link.rest} in this repository`;

const githubProblem = async (
  link: GitHubLink,
  repo: Repo,
  net: Net,
): Promise<string | undefined> => {
  if (link.kind === "compare") return compareProblem(link, net);
  if (link.kind === "blob") return blobProblem(link, net);
  if (isOwnWorkflowLink(link, repo)) return workflowProblem(link, repo);
  await net.heads(link.repoUrl, []);
  return undefined;
};

const META_REFRESH = /<meta\s+http-equiv=["']refresh["']\s+content=["']\d+;\s*url=([^"']+)["']/i;

interface PageCheck {
  readonly net: Net;
  readonly url: string;
  readonly page: string;
  readonly fragment: string | undefined;
}

interface RedirectState {
  readonly at: string;
  readonly state: NetResponse;
  readonly hops: number;
}

const followRedirects = async (
  context: PageCheck,
  redirect: RedirectState,
): Promise<NetResponse> => {
  const next =
    redirect.state.status === HTTP_OK && redirect.hops < MAX_REDIRECT_HOPS
      ? META_REFRESH.exec(redirect.state.body)?.[1]
      : undefined;
  if (next === undefined) return redirect.state;
  const at = new URL(next, redirect.at).href;
  const state = await context.net.get(at);
  return followRedirects(context, { at, state, hops: redirect.hops + 1 });
};

const pageProblem = async (context: PageCheck): Promise<string | undefined> => {
  const initial = await context.net.get(context.page);
  const state = await followRedirects(context, { at: context.page, state: initial, hops: 0 });
  if (state.status !== HTTP_OK) return `${context.url}: HTTP ${String(state.status)}`;
  const { fragment } = context;
  if (fragment === undefined || fragment === "") return undefined;
  const marker = `id=["']${escapeRegExp(decode(fragment) ?? fragment)}["']`;
  if (new RegExp(marker).test(state.body)) return undefined;
  return `${context.url}: no element #${fragment}`;
};

export function checkUrl(url: string, repo: Repo, net: Net): Promise<string | undefined> {
  const match = GITHUB.exec(url);
  if (match) return githubProblem(githubLink(url, match), repo, net);
  const [page = url, fragment] = url.split("#");
  return pageProblem({ net, url, page, fragment });
}

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const checkUrlSafely = async (url: string, repo: Repo, net: Net): Promise<string | undefined> => {
  try {
    return await checkUrl(url, repo, net);
  } catch (error: unknown) {
    return `${url}: ${errorMessage(error)}`;
  }
};

const externalUrls = (repo: Repo): string[] => [
  ...new Set(
    authoredMarkdown(repo)
      .flatMap((file) => links(repo.read(file)))
      .filter((target) => /^https?:/.test(target)),
  ),
];

const externalLinkProblems = async (repo: Repo, net: Net): Promise<string[]> => {
  const urls = externalUrls(repo);
  const results = await Promise.all(urls.map((url) => checkUrlSafely(url, repo, net)));
  const unknown = repo.slug
    ? []
    : ["this repository is unknown: set GITHUB_REPOSITORY or an origin remote on GitHub"];
  return [...unknown, ...results.filter((result): result is string => result !== undefined)];
};

const compareLink = (repo: Repo): RegExpExecArray | undefined =>
  links(repo.read("docs/practice.md"))
    .map((url) => GITHUB.exec(url))
    .find((match): match is RegExpExecArray => match?.[3] === "compare");

interface ReferenceLink {
  readonly owner: string;
  readonly name: string;
  readonly range: string;
  readonly base: string;
  readonly head: string;
}

interface ReferenceCommits extends ReferenceLink {
  readonly baseSha: string;
  readonly headSha: string;
}

const referenceLink = (match: RegExpExecArray): ReferenceLink => {
  const [, owner = "", name = "", , range = ""] = match;
  const [base = "", head = ""] = range.split("...");
  return { owner, name, range, base, head };
};

const missingReference = (problem: string): { problems: string[]; notes: string[] } => ({
  problems: [problem],
  notes: [],
});

const referenceFileProblems = async (
  repo: Repo,
  net: Net,
  link: ReferenceCommits,
): Promise<string[]> => {
  const raw = (sha: string): string =>
    `https://raw.githubusercontent.com/${link.owner}/${link.name}/${sha}/${SPEC}`;
  const [step1, step2] = await Promise.all([
    net.get(raw(link.baseSha)),
    net.get(raw(link.headSha)),
  ]);
  if (step1.status !== HTTP_OK || step2.status !== HTTP_OK)
    return [
      `${link.owner}/${link.name} ${link.range}: HTTP ${String(step1.status)} / ${String(step2.status)}`,
    ];
  const baseline = scenarioRows(repo.read(SPEC));
  return checkReference(baseline, resetValues(baseline), [step1.body, step2.body]);
};

const referenceWithHeads = async (
  repo: Repo,
  net: Net,
  link: ReferenceLink,
): Promise<{ problems: string[]; notes: string[] }> => {
  const shas = await net
    .heads(`https://github.com/${link.owner}/${link.name}.git`, [link.base, link.head])
    .catch(() => new Map<string, string>());
  const baseSha = shas.get(link.base);
  const headSha = shas.get(link.head);
  if (!baseSha || !headSha)
    return missingReference(
      `${link.owner}/${link.name}: branches ${link.base} or ${link.head} are not readable`,
    );
  const notes = [
    `step1-reference: ${link.owner}/${link.name} ${link.base}@${baseSha}, ${link.head}@${headSha}`,
  ];
  const commits: ReferenceCommits = { ...link, baseSha, headSha };
  return { problems: await referenceFileProblems(repo, net, commits), notes };
};

const referenceCheck = (repo: Repo, net: Net): Promise<{ problems: string[]; notes: string[] }> => {
  const compare = compareLink(repo);
  if (compare === undefined)
    return Promise.resolve(
      missingReference("docs/practice.md: the link to the solved step 2 comparison is missing"),
    );
  return referenceWithHeads(repo, net, referenceLink(compare));
};

/** Online checks; `notes` names the exact reference commits so a red run can be traced after the branches move. */
export async function checkOnline(
  repo: Repo,
  net: Net,
): Promise<{ report: Report; notes: string[] }> {
  const external = await externalLinkProblems(repo, net);
  const reference = await referenceCheck(repo, net);
  return {
    report: new Map<string, string[]>([
      ["external-links", external],
      ["step1-reference", reference.problems],
    ]),
    notes: reference.notes,
  };
}
