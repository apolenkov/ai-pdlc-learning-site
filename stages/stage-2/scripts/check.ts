// Maintainer checks for the late-start kit of course step 2 (ai-pdlc-learning-stage-2).
// The kit is Markdown only and learners never run this. The check has no dependencies: Node.js 26 runs
// TypeScript directly by stripping the types. scripts/package.json only pins the packages of the tsc type check.
//
//   node scripts/check.ts            baseline contract, facts shared by the step documents, local links
//   node scripts/check.ts --online   also the course pages, the step 1 reference branches, links to other steps
//
// The checks live in scripts/check/: markdown.ts reads documents, contract.ts holds the exercise rules,
// content.ts and reference.ts check offline, online.ts reaches the network through an injectable Net.

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { checkContent } from "./check/content.ts";
import { checkOnline, realNet } from "./check/online.ts";
import type { Repo, Report } from "./check/types.ts";

export * from "./check/content.ts";
export * from "./check/contract.ts";
export * from "./check/markdown.ts";
export * from "./check/online.ts";
export * from "./check/reference.ts";
export type * from "./check/types.ts";

type GitReader = (args: string[]) => string;

const trackedFiles = (root: string, git: GitReader): string[] => {
  try {
    return git(["ls-files"]).split("\n").filter(Boolean);
  } catch {
    return readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join("/"))
      .filter((file) => !/(^|\/)(\.git|node_modules)\//.test(file));
  }
};

const remoteSlug = (git: GitReader): string => {
  try {
    const remote = git(["remote", "get-url", "origin"]);
    return /github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\s*$/.exec(remote)?.[1] ?? "";
  } catch {
    return "";
  }
};

const repoSlug = (git: GitReader): string => {
  const fromEnv = process.env.GITHUB_REPOSITORY ?? "";
  return fromEnv === "" ? remoteSlug(git) : fromEnv;
};

/** Tracked files of a checkout; outside Git (an unpacked archive) every file but .git and node_modules. */
export function localRepo(root: string): Repo {
  const git: GitReader = (args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const files = trackedFiles(root, git);
  const slug = repoSlug(git);
  // Checkouts with CRLF line ends (Windows) are read as LF, like the files in Git.
  return {
    slug,
    files,
    read: (path) => readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n"),
  };
}

const reportLines = (report: Report): string[] =>
  [...report].flatMap(([check, problems]) => [
    `${problems.length > 0 ? "FAIL" : "ok  "} ${check}`,
    ...problems.map((problem) => `     ${problem}`),
  ]);

const printReport = (report: Report): number => {
  const failed = [...report].filter(([, problems]) => problems.length > 0).length;
  console.log(reportLines(report).join("\n"));
  console.log(
    failed > 0
      ? `\n${String(failed)} of ${String(report.size)} checks failed`
      : `\nall ${String(report.size)} checks passed`,
  );
  return failed;
};

const mergedReport = (base: Report, online: Report): Report => new Map([...base, ...online]);

const main = async (): Promise<void> => {
  const repo = localRepo(join(import.meta.dirname, ".."));
  const base = checkContent(repo);
  const online = process.argv.includes("--online") ? await checkOnline(repo, realNet) : undefined;
  if (online !== undefined && online.notes.length > 0)
    console.log(online.notes.map((note) => `note ${note}`).join("\n"));
  const failed = printReport(online === undefined ? base : mergedReport(base, online.report));
  if (failed > 0) process.exit(1);
};

if (import.meta.main) await main();
