import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { isEntryPoint } from "./entry.js";
import { isGitSha } from "./hashes.js";
import { byCodeUnit } from "./order.js";

const run = promisify(execFile);
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));

export const MTP_SOURCE = "https://github.com/mattpocock/skills.git";
export const LOCK_PATH = resolve(root, ".agents/mtp-skills.lock.json");
export const SKILLS_ROOT = resolve(root, ".agents/skills");

export const managedSkills = [
  { name: "grill-with-docs", upstreamPath: "skills/engineering/grill-with-docs" },
  { name: "grilling", upstreamPath: "skills/productivity/grilling" },
  { name: "domain-modeling", upstreamPath: "skills/engineering/domain-modeling" },
] as const;

type ManagedSkill = (typeof managedSkills)[number];

export type ProvenanceFile = Readonly<{ upstreamPath: string; localPath: string; sha256: string }>;
export type MtpLock = Readonly<{
  schemaVersion: 1;
  source: string;
  commit: string;
  license: Readonly<{
    type: "MIT";
    upstreamPath: "LICENSE";
    localPath: ".agents/skills/MTP-LICENSE";
    sha256: string;
  }>;
  rootSkills: readonly ["grill-with-docs"];
  managedSkills: readonly string[];
  dependencyClosure: Readonly<Record<string, readonly string[]>>;
  excludedSkills: readonly ["to-spec"];
  files: readonly ProvenanceFile[];
}>;

export const assertFullSha = (value: string): void => {
  if (!isGitSha(value)) throw new Error("MTP_SHA must be a full 40-character lowercase Git SHA");
};

const sha256 = (content: Buffer): string => createHash("sha256").update(content).digest("hex");

// Lock paths always use "/", whatever the platform's separator is.
const posixRelative = (from: string, to: string): string => relative(from, to).split(sep).join("/");

async function listFilesUnder(rootDirectory: string, current: string): Promise<string[]> {
  const entries = await readdir(current, { withFileTypes: true });
  const sorted = entries.toSorted((left, right) => byCodeUnit(left.name, right.name));
  const nested = await Promise.all(
    sorted.map(async (entry) => {
      const path = resolve(current, entry.name);
      if (entry.isDirectory()) return listFilesUnder(rootDirectory, path);
      if (entry.isFile()) return [path];
      throw new Error(
        `${posixRelative(rootDirectory, path)} is not a regular file; links and special files are not allowed in a skill`,
      );
    }),
  );
  return nested.flat();
}

const listFiles = (directory: string): Promise<string[]> => listFilesUnder(directory, directory);

const cloneAtCommit = async (commit: string, destination: string): Promise<void> => {
  await run("git", ["init", "--quiet", destination]);
  await run("git", ["-C", destination, "remote", "add", "origin", MTP_SOURCE]);
  await run("git", ["-C", destination, "fetch", "--quiet", "--depth", "1", "origin", commit]);
  await run("git", ["-C", destination, "checkout", "--quiet", "--detach", "FETCH_HEAD"]);
  const { stdout } = await run("git", ["-C", destination, "rev-parse", "HEAD"]);
  if (stdout.trim() !== commit) {
    throw new Error(`upstream resolved to ${stdout.trim()}, expected ${commit}`);
  }
};

async function filesForSkill(checkout: string, skill: ManagedSkill): Promise<ProvenanceFile[]> {
  const sourceDirectory = resolve(checkout, skill.upstreamPath);
  const sourcePaths = await listFiles(sourceDirectory);
  return Promise.all(
    sourcePaths.map(async (sourcePath) => {
      const suffix = posixRelative(sourceDirectory, sourcePath);
      return {
        upstreamPath: `${skill.upstreamPath}/${suffix}`,
        localPath: `.agents/skills/${skill.name}/${suffix}`,
        sha256: sha256(await readFile(sourcePath)),
      };
    }),
  );
}

function licenseFile(license: Buffer): MtpLock["license"] {
  return {
    type: "MIT",
    upstreamPath: "LICENSE",
    localPath: ".agents/skills/MTP-LICENSE",
    sha256: sha256(license),
  };
}

export const buildLock = async (checkout: string, commit: string): Promise<MtpLock> => {
  assertFullSha(commit);
  const skillFiles = await Promise.all(
    managedSkills.map((skill) => filesForSkill(checkout, skill)),
  );
  const files = skillFiles
    .flat()
    .toSorted((left, right) => byCodeUnit(left.localPath, right.localPath));
  const license = await readFile(resolve(checkout, "LICENSE"));
  return {
    schemaVersion: 1,
    source: MTP_SOURCE,
    commit,
    license: licenseFile(license),
    rootSkills: ["grill-with-docs"],
    managedSkills: managedSkills.map(({ name }) => name),
    dependencyClosure: {
      "grill-with-docs": ["grilling", "domain-modeling"],
    },
    excludedSkills: ["to-spec"],
    files,
  };
};

const serializeLock = (lock: MtpLock): string => `${JSON.stringify(lock, null, 2)}\n`;

const assertLockShape = (lock: MtpLock): void => {
  const schemaVersion: unknown = lock.schemaVersion;
  if (schemaVersion !== 1 || lock.source !== MTP_SOURCE) {
    throw new Error("unsupported MTP provenance lock");
  }
  assertFullSha(lock.commit);
  const expected = managedSkills.map(({ name }) => name);
  if (JSON.stringify(lock.managedSkills) !== JSON.stringify(expected)) {
    throw new Error("MTP managed skill closure differs from the repository contract");
  }
};

function allLockedFiles(lock: MtpLock): ProvenanceFile[] {
  return [
    ...lock.files,
    {
      upstreamPath: lock.license.upstreamPath,
      localPath: lock.license.localPath,
      sha256: lock.license.sha256,
    },
  ];
}

async function assertLockedFileMatches(projectRoot: string, file: ProvenanceFile): Promise<void> {
  const localPath = resolve(projectRoot, file.localPath);
  const actual = sha256(await readFile(localPath));
  if (actual !== file.sha256) {
    throw new Error(`${file.localPath} does not match MTP provenance lock`);
  }
}

async function verifyLockedFiles(lock: MtpLock, projectRoot: string): Promise<void> {
  await allLockedFiles(lock).reduce(async (previous, file) => {
    await previous;
    await assertLockedFileMatches(projectRoot, file);
  }, Promise.resolve());
}

function expectedSkillFiles(lock: MtpLock, skillName: string): string[] {
  return lock.files
    .filter((file) => file.localPath.startsWith(`.agents/skills/${skillName}/`))
    .map((file) => file.localPath)
    .toSorted();
}

async function assertSkillFilesMatch(
  lock: MtpLock,
  projectRoot: string,
  skill: ManagedSkill,
): Promise<void> {
  const expectedFiles = expectedSkillFiles(lock, skill.name);
  const actualFiles = (await listFiles(resolve(projectRoot, ".agents/skills", skill.name)))
    .map((file) => posixRelative(projectRoot, file))
    .toSorted();
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
    throw new Error(`${skill.name} contains files outside the MTP provenance lock`);
  }
}

export const verifyInstalledSkills = async (lock: MtpLock, projectRoot = root): Promise<void> => {
  assertLockShape(lock);
  await verifyLockedFiles(lock, projectRoot);
  await managedSkills.reduce(async (previous, skill) => {
    await previous;
    await assertSkillFilesMatch(lock, projectRoot, skill);
  }, Promise.resolve());
};

async function installSkillFile(checkout: string, file: ProvenanceFile): Promise<void> {
  const target = resolve(root, file.localPath);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(resolve(checkout, file.upstreamPath), target);
}

async function installManagedSkill(
  checkout: string,
  lock: MtpLock,
  skill: ManagedSkill,
): Promise<void> {
  const destination = resolve(SKILLS_ROOT, skill.name);
  await rm(destination, { recursive: true, force: true });
  const files = lock.files.filter((entry) =>
    entry.localPath.startsWith(`.agents/skills/${skill.name}/`),
  );
  await files.reduce(async (previous, file) => {
    await previous;
    await installSkillFile(checkout, file);
  }, Promise.resolve());
}

const installFromCheckout = async (checkout: string, lock: MtpLock): Promise<void> => {
  await managedSkills.reduce(async (previous, skill) => {
    await previous;
    await installManagedSkill(checkout, lock, skill);
  }, Promise.resolve());
  await mkdir(SKILLS_ROOT, { recursive: true });
  await copyFile(resolve(checkout, "LICENSE"), resolve(root, lock.license.localPath));
};

async function readExistingLock(allowMissing: boolean): Promise<MtpLock | undefined> {
  try {
    return JSON.parse(await readFile(LOCK_PATH, "utf8")) as MtpLock;
  } catch (error) {
    if (!allowMissing) throw error;
    return undefined;
  }
}

function assertSnapshotMatches(candidate: MtpLock, existing: MtpLock): void {
  if (serializeLock(candidate) !== serializeLock(existing)) {
    throw new Error(
      "upstream snapshot differs from the committed MTP provenance lock; run npm run skills:update -- <full-sha>",
    );
  }
}

async function removeObsoleteSkill(name: string): Promise<void> {
  if (!/^[a-z0-9-]+$/u.test(name)) {
    throw new Error(`unsafe obsolete managed skill name: ${name}`);
  }
  await rm(resolve(SKILLS_ROOT, name), { recursive: true, force: true });
}

async function removeObsoleteSkills(existing: MtpLock, candidate: MtpLock): Promise<void> {
  const removed = existing.managedSkills.filter((name) => !candidate.managedSkills.includes(name));
  await removed.reduce(async (previous, name) => {
    await previous;
    await removeObsoleteSkill(name);
  }, Promise.resolve());
}

async function writeLockFile(lock: MtpLock): Promise<void> {
  await mkdir(dirname(LOCK_PATH), { recursive: true });
  await writeFile(LOCK_PATH, serializeLock(lock), "utf8");
}

type CandidateTarget = Readonly<{ mode: "install" | "update"; existing: MtpLock | undefined }>;

async function applyCandidate(
  temporary: string,
  candidate: MtpLock,
  target: CandidateTarget,
): Promise<void> {
  if (target.mode === "install" && target.existing) {
    assertSnapshotMatches(candidate, target.existing);
  }
  if (target.mode === "update" && target.existing) {
    await removeObsoleteSkills(target.existing, candidate);
  }
  await installFromCheckout(temporary, candidate);
  if (target.mode === "update") await writeLockFile(candidate);
  await verifyInstalledSkills(candidate);
}

const sync = async (mode: "install" | "update" | "check", updateSha?: string): Promise<void> => {
  if (mode === "check") {
    const lock = JSON.parse(await readFile(LOCK_PATH, "utf8")) as MtpLock;
    await verifyInstalledSkills(lock);
    process.stdout.write(`MTP skills: PASS (${lock.commit}; ${String(lock.files.length)} files)\n`);
    return;
  }
  const existing = await readExistingLock(mode === "update");
  const commit = mode === "update" ? (updateSha ?? "") : (existing?.commit ?? "");
  assertFullSha(commit);
  if (mode === "install" && existing) assertLockShape(existing);
  const temporary = await mkdtemp(resolve(tmpdir(), "mtp-skills-sync-"));
  try {
    await cloneAtCommit(commit, temporary);
    const candidate = await buildLock(temporary, commit);
    await applyCandidate(temporary, candidate, { mode, existing });
    process.stdout.write(
      `MTP skills ${mode === "update" ? "updated" : "installed"}: ${commit}; ${String(candidate.files.length)} files\n`,
    );
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
};

function isSyncMode(value: string): value is "install" | "update" | "check" {
  return value === "install" || value === "update" || value === "check";
}

async function runCli(): Promise<void> {
  const command = process.argv[2] ?? "install";
  if (!isSyncMode(command)) throw new Error(`unknown command: ${command}`);
  await sync(command, process.argv[3]);
}

if (await isEntryPoint(import.meta.url)) {
  try {
    await runCli();
  } catch (error) {
    process.stderr.write(
      `MTP skills: FAIL — ${error instanceof Error ? error.message : String(error)}\n`,
      () => {
        process.exit(1);
      },
    );
  }
}
