import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";

import { byCodeUnit } from "../order.js";
import { assertPinnedWorkspace } from "../workspace.js";
import { type PlanningProvenance, provenancePath } from "./planning-provenance.js";
import {
  activeChangeNames,
  gitBlob,
  type PlanningTreeFile,
  planningTreeFiles,
  sha256,
} from "./planning-tree.js";

const run = promisify(execFile);

async function walkFiles(projectRoot: string, rootPath: string): Promise<string[]> {
  const entries = await readdir(resolve(projectRoot, rootPath), { withFileTypes: true }).catch(
    () => {
      throw new Error(
        `prepared course context is missing ${rootPath}; ask the organizer to complete the personal import base`,
      );
    },
  );
  const nested = await Promise.all(
    entries
      .toSorted((left, right) => byCodeUnit(left.name, right.name))
      .map(async (entry) => {
        const relativePath = `${rootPath}/${entry.name}`;
        if (entry.isDirectory()) return walkFiles(projectRoot, relativePath);
        if (entry.isFile()) return [relativePath];
        throw new Error(`prepared course context contains unsupported entry ${relativePath}`);
      }),
  );
  return nested.flat();
}

function equalList(actual: readonly string[], expected: readonly string[]): boolean {
  return (
    actual.length === expected.length && actual.every((value, index) => value === expected[index])
  );
}

type DifferenceOptions = Readonly<{
  missingLabel: string;
  missing: readonly string[];
  unexpectedLabel: string;
  unexpected: readonly string[];
}>;

function describeDifferences(options: DifferenceOptions): string {
  const { missingLabel, missing, unexpectedLabel, unexpected } = options;
  return [
    missing.length ? `${missingLabel}: ${missing.join(", ")}` : "",
    unexpected.length ? `${unexpectedLabel}: ${unexpected.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("; ");
}

function assertManifestMatchesSource(
  provenance: PlanningProvenance,
  sourceFiles: readonly PlanningTreeFile[],
): void {
  const manifestPaths = provenance.files.map(({ path }) => path);
  const sourcePaths = sourceFiles.map(({ path }) => path);
  if (equalList(manifestPaths, sourcePaths)) return;
  const manifestSet = new Set(manifestPaths);
  const sourceSet = new Set(sourcePaths);
  const missing = sourcePaths.filter((path) => !manifestSet.has(path));
  const unexpected = manifestPaths.filter((path) => !sourceSet.has(path));
  const details = describeDifferences({
    missingLabel: "missing manifest files",
    missing,
    unexpectedLabel: "unexpected manifest files",
    unexpected,
  });
  throw new Error(
    `${provenancePath}: file inventory does not match planning source tree ${provenance.source.commit}: ${details}`,
  );
}

type ImportedFilesContext = Readonly<{
  projectRoot: string;
  provenance: PlanningProvenance;
  sourcePaths: readonly string[];
}>;

async function assertImportedFilesMatchSource(context: ImportedFilesContext): Promise<void> {
  const { projectRoot, provenance, sourcePaths } = context;
  const importedFiles = (
    await Promise.all([
      walkFiles(projectRoot, provenance.imports.mainSpecsRoot),
      ...provenance.imports.activeChanges.map((name) =>
        walkFiles(projectRoot, `openspec/changes/${name}`),
      ),
    ])
  )
    .flat()
    .toSorted();
  const importedSet = new Set(importedFiles);
  const missing = sourcePaths.filter((path) => !importedSet.has(path));
  const unexpected = importedFiles.filter((path) => !sourcePaths.includes(path));
  if (missing.length || unexpected.length) {
    const details = describeDifferences({
      missingLabel: "missing imported files",
      missing,
      unexpectedLabel: "unexpected imported files",
      unexpected,
    });
    throw new Error(
      `imported planning inventory does not match planning source tree ${provenance.source.commit}: ${details}`,
    );
  }
}

export type ImportedPlanningCheck = Readonly<{
  projectRoot: string;
  sourceWorkspace: string;
  provenance: PlanningProvenance;
  environment: NodeJS.ProcessEnv;
}>;

function findSourceFile(
  sourceByPath: ReadonlyMap<string, PlanningTreeFile>,
  manifestFile: PlanningProvenance["files"][number],
): PlanningTreeFile {
  const sourceFile = sourceByPath.get(manifestFile.path);
  if (!sourceFile) {
    throw new Error(`${provenancePath}: planning source tree has no ${manifestFile.path}`);
  }
  return sourceFile;
}

async function assertSourceBlobMatches(
  check: ImportedPlanningCheck,
  manifestFile: PlanningProvenance["files"][number],
  sourceFile: PlanningTreeFile,
): Promise<void> {
  const { sourceWorkspace, provenance } = check;
  if (manifestFile.blob !== sourceFile.blob) {
    throw new Error(
      `${provenancePath}: Git blob does not match planning source tree ${provenance.source.commit}: ${manifestFile.path}`,
    );
  }
  const sourceBytes = await gitBlob(sourceWorkspace, sourceFile.blob);
  if (sha256(sourceBytes) !== manifestFile.sha256) {
    throw new Error(
      `${provenancePath}: SHA-256 does not match planning source blob ${sourceFile.blob}: ${manifestFile.path}`,
    );
  }
}

async function assertImportedFileMatches(
  check: ImportedPlanningCheck,
  manifestFile: PlanningProvenance["files"][number],
  sourceFile: PlanningTreeFile,
): Promise<void> {
  await assertSourceBlobMatches(check, manifestFile, sourceFile);
  const { projectRoot, provenance } = check;
  const { stdout: importedBlob } = await run("git", [
    "-C",
    projectRoot,
    "hash-object",
    `--path=${manifestFile.path}`,
    "--",
    manifestFile.path,
  ]);
  if (importedBlob.trim() !== sourceFile.blob) {
    throw new Error(
      `imported planning file differs from planning source tree ${provenance.source.commit}: ${manifestFile.path}`,
    );
  }
}

async function assertFilesMatch(
  check: ImportedPlanningCheck,
  sourceFiles: readonly PlanningTreeFile[],
): Promise<void> {
  const sourceByPath = new Map<string, PlanningTreeFile>(
    sourceFiles.map((file): [string, PlanningTreeFile] => [file.path, file]),
  );
  await check.provenance.files.reduce(async (previous, manifestFile) => {
    await previous;
    const sourceFile = findSourceFile(sourceByPath, manifestFile);
    await assertImportedFileMatches(check, manifestFile, sourceFile);
  }, Promise.resolve());
}

export async function assertImportedPlanningMatchesSource(
  check: ImportedPlanningCheck,
): Promise<void> {
  const { sourceWorkspace, provenance, environment } = check;
  await assertPinnedWorkspace(provenance.source, sourceWorkspace, environment);
  const treeFiles = await planningTreeFiles(sourceWorkspace, provenance.source.commit);
  const sourceChanges = activeChangeNames(treeFiles);
  if (!equalList(provenance.imports.activeChanges, sourceChanges)) {
    throw new Error(
      `${provenancePath}: active Changes do not match planning source tree ${provenance.source.commit}; expected ${sourceChanges.join(", ") || "none"}`,
    );
  }

  const importedPrefixes = [
    `${provenance.imports.mainSpecsRoot}/`,
    ...provenance.imports.activeChanges.map((name) => `openspec/changes/${name}/`),
  ];
  const sourceFiles = treeFiles.filter(({ path }) =>
    importedPrefixes.some((prefix) => path.startsWith(prefix)),
  );
  assertManifestMatchesSource(provenance, sourceFiles);
  const sourcePaths = sourceFiles.map(({ path }) => path);
  await assertImportedFilesMatchSource({ projectRoot: check.projectRoot, provenance, sourcePaths });
  await assertFilesMatch(check, sourceFiles);
}
