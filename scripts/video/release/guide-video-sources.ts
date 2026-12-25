import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import {
  readSourcesManifest,
  sourcesAssetsDir,
  sourcesManifestPath,
} from '../player/guide-video/guide-video.ts';
import {
  download,
  errorText,
  existingHash,
  type FetchTools,
  matches,
  normalizePortablePath,
  removeDirectory,
  SHORT_HASH_LENGTH,
} from './guide-video-fetch-common.ts';
import {
  applyStaleRetirement,
  planStaleRequestIds,
  type StaleRetirement,
} from './guide-video-stale.ts';
import type { SourcesManifest } from './video-manifest.ts';
import { hashFile } from './video-manifest.ts';

type SourcesManifestFile = SourcesManifest['files'][number];
interface MissingSource {
  readonly file: SourcesManifestFile;
  readonly localHash: string | undefined;
}
interface LocalBackup {
  readonly kept: string;
  readonly keptMatches: boolean;
}

const sha256Pattern = /^[0-9a-f]{64}$/iu;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isUnknownArray = (value: unknown): value is readonly unknown[] => Array.isArray(value);

/**
 * Canonical relative path of an archive entry. The manifest spelling and exactly one leading `./`
 * are accepted, with a single trailing `/` marking a directory. Traversal, absolute and drive
 * paths, empty or `.` segments, repeated `./` and root entries are rejected without normalization.
 */
const archiveEntryPath = (entry: string): string | undefined => {
  const withoutDirectorySlash = entry.endsWith('/') ? entry.slice(0, -1) : entry;
  const path = withoutDirectorySlash.startsWith('./')
    ? withoutDirectorySlash.slice(2)
    : withoutDirectorySlash;
  if (path === '' || path.startsWith('/') || path.startsWith('./') || /^[A-Za-z]:/u.test(path))
    return undefined;
  const segments = path.split('/');
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..'))
    return undefined;
  return segments.join('/');
};

const isUnsafeManifestPath = (path: string): boolean =>
  path === '' ||
  path === '..' ||
  path.startsWith('../') ||
  path.startsWith('/') ||
  /^[a-z]:/iu.test(path);

const validateSourceSha = (sha256: unknown, normalized: string): void => {
  if (typeof sha256 !== 'string' || !sha256Pattern.test(sha256))
    throw new Error(`sources manifest has an invalid sha256 for ${normalized}`);
};

const validateSourcesManifestFile = (value: unknown, seen: Set<string>): void => {
  if (!isRecord(value)) throw new Error('sources manifest has a file without a path');
  const path = value.path;
  if (typeof path !== 'string' || path.trim() === '')
    throw new Error('sources manifest has a file without a path');
  const normalized = normalizePortablePath(path);
  if (isUnsafeManifestPath(normalized))
    throw new Error(`sources manifest has an unsafe file path: ${path}`);
  if (seen.has(normalized)) throw new Error(`sources manifest repeats ${normalized}`);
  seen.add(normalized);
  validateSourceSha(value.sha256, normalized);
};

const validateSourcesManifest = (manifest: SourcesManifest): void => {
  const files: unknown = manifest.files;
  if (!isUnknownArray(files) || files.length === 0)
    throw new Error('sources manifest has no files');
  const seen = new Set<string>();
  for (const file of files) validateSourcesManifestFile(file, seen);
};

const tarEntries = (tar: string): Promise<string[]> =>
  new Promise((done, fail) => {
    const list = spawn('tar', ['-tf', tar], { stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    list.stdout.on('data', (chunk: Buffer) => {
      out += chunk.toString();
    });
    list.on('error', fail);
    list.on('close', (code) => {
      if (code === 0) done(out.split('\n').filter(Boolean));
      else fail(new Error('tar -t failed'));
    });
  });

const untar = (tar: string, dir: string): Promise<void> =>
  new Promise((done, fail) => {
    const extract = spawn('tar', ['-xf', tar, '-C', dir], { stdio: 'ignore' });
    extract.on('error', fail);
    extract.on('close', (code) => {
      if (code === 0) done();
      else fail(new Error('tar -x failed'));
    });
  });

const missingSources = async (
  target: string,
  files: readonly SourcesManifestFile[],
): Promise<MissingSource[]> => {
  const missing: MissingSource[] = [];
  for (const file of files) {
    const localHash = await existingHash(resolve(target, file.path));
    if (localHash !== file.sha256) missing.push({ file, localHash });
  }
  return missing;
};

const localBackupOf = async (
  target: string,
  file: SourcesManifestFile,
  localHash: string,
): Promise<LocalBackup> => {
  const kept = `${file.path}.local-${localHash.slice(0, SHORT_HASH_LENGTH)}`;
  const keptHash = await existingHash(resolve(target, kept)).catch((error: unknown) => {
    throw new Error(`cannot keep local ${file.path}: ${kept} is not usable (${errorText(error)})`, {
      cause: error,
    });
  });
  if (keptHash !== undefined && keptHash !== localHash)
    throw new Error(`cannot keep local ${file.path}: ${kept} already exists`);
  return { kept, keptMatches: keptHash === localHash };
};

const planLocalBackups = async (
  target: string,
  missing: readonly MissingSource[],
): Promise<Map<string, LocalBackup>> => {
  const localBackups = new Map<string, LocalBackup>();
  for (const { file, localHash } of missing) {
    if (localHash !== undefined)
      localBackups.set(file.path, await localBackupOf(target, file, localHash));
  }
  return localBackups;
};

const allowedArchiveEntries = (files: readonly SourcesManifestFile[]): Set<string> =>
  new Set(
    files.flatMap((file) => {
      const path = archiveEntryPath(file.path);
      if (path === undefined) throw new Error(`invalid source path in the manifest: ${file.path}`);
      return path.split('/').map((_, i, parts) => parts.slice(0, i + 1).join('/'));
    }),
  );

const assertArchiveEntries = async (tar: string, allowed: ReadonlySet<string>): Promise<void> => {
  if (
    (await tarEntries(tar)).some((entry) => {
      const path = archiveEntryPath(entry);
      return path === undefined || !allowed.has(path);
    })
  )
    throw new Error('archive has entries that are not in the manifest');
};

const verifyUnpackedSources = async (
  unpacked: string,
  files: readonly SourcesManifestFile[],
): Promise<void> => {
  for (const file of files)
    if (!(await matches(resolve(unpacked, file.path), file.sha256)))
      throw new Error(`${file.path} does not match the manifest`);
};

const keepLocalSource = async (
  target: string,
  file: SourcesManifestFile,
  localBackups: ReadonlyMap<string, LocalBackup>,
): Promise<void> => {
  const backup = localBackups.get(file.path);
  if (backup === undefined) throw new Error(`no local backup planned for ${file.path}`);
  if (backup.keptMatches) await rm(resolve(target, backup.kept));
  await rename(resolve(target, file.path), resolve(target, backup.kept));
  process.stderr.write(`fetch-guide-video: kept local ${file.path} as ${backup.kept}\n`);
};

interface SourceInstall {
  unpacked: string;
  target: string;
  missing: readonly MissingSource[];
  localBackups: ReadonlyMap<string, LocalBackup>;
}

const installMissingSources = async (install: SourceInstall): Promise<void> => {
  for (const { file, localHash } of install.missing) {
    const targetFile = resolve(install.target, file.path);
    if (localHash !== undefined) await keepLocalSource(install.target, file, install.localBackups);
    await mkdir(dirname(targetFile), { recursive: true });
    await rename(resolve(install.unpacked, file.path), targetFile);
  }
};

interface SourceFetchPlan {
  readonly target: string;
  readonly missing: MissingSource[];
  readonly localBackups: Map<string, LocalBackup>;
  readonly retirement: StaleRetirement[];
}

const planSourceFetch = async (
  root: string,
  manifest: SourcesManifest,
  block: string,
): Promise<SourceFetchPlan> => {
  const target = resolve(root, sourcesAssetsDir(block));
  const manifestPaths = new Set(manifest.files.map((file) => normalizePortablePath(file.path)));
  const missing = await missingSources(target, manifest.files);
  const retirement = await planStaleRequestIds(target, manifestPaths);
  const localBackups = await planLocalBackups(target, missing);
  return { target, missing, localBackups, retirement };
};

interface PreparedSourceWork {
  readonly work: string;
  readonly url: string;
}

const prepareSourceWork = async (
  target: string,
  manifest: SourcesManifest,
): Promise<PreparedSourceWork> => {
  if (manifest.url === undefined) throw new Error('not published, the author keeps them');
  await mkdir(target, { recursive: true });
  const work = await mkdtemp(resolve(target, '.sources-'));
  return { work, url: manifest.url };
};

interface SourceArchiveTask {
  readonly work: string;
  readonly url: string;
  readonly manifest: SourcesManifest;
  readonly downloadFile: typeof download;
}

const verifyDownloadedArchive = async (tar: string, manifest: SourcesManifest): Promise<void> => {
  const size = (await stat(tar)).size;
  if (size !== manifest.size || (await hashFile(tar)) !== manifest.sha256)
    throw new Error(`downloaded archive does not match the manifest (${size} bytes)`);
};

const unpackSourceArchive = async (task: SourceArchiveTask): Promise<string> => {
  const tar = resolve(task.work, `${task.manifest.file}.part`);
  await task.downloadFile(task.url, tar);
  await verifyDownloadedArchive(tar, task.manifest);
  await assertArchiveEntries(tar, allowedArchiveEntries(task.manifest.files));
  const unpacked = resolve(task.work, 'x');
  await mkdir(unpacked);
  await untar(tar, unpacked);
  await verifyUnpackedSources(unpacked, task.manifest.files);
  return unpacked;
};

const fetchMissingSources = async (
  plan: SourceFetchPlan,
  manifest: SourcesManifest,
  tools: FetchTools,
): Promise<'present' | 'fetched'> => {
  if (plan.missing.length === 0) {
    await applyStaleRetirement(plan.target, plan.retirement);
    return 'present';
  }
  const prepared = await prepareSourceWork(plan.target, manifest);
  try {
    const unpacked = await unpackSourceArchive({
      work: prepared.work,
      url: prepared.url,
      manifest,
      downloadFile: tools.downloadFile,
    });
    await installMissingSources({
      unpacked,
      target: plan.target,
      missing: plan.missing,
      localBackups: plan.localBackups,
    });
    await applyStaleRetirement(plan.target, plan.retirement);
    return 'fetched';
  } finally {
    // Cleanup must not replace the fetch result or its diagnostic.
    await tools.remove(prepared.work).catch(() => undefined);
  }
};

interface SourceFetchTask {
  readonly root: string;
  readonly tools: FetchTools;
  readonly block?: string;
}

/** One sources fetch with the tools chosen by the caller: `fetchSources` uses it with the real ones. */
export const runSourcesFetch = async (
  task: SourceFetchTask,
): Promise<'present' | 'fetched' | 'skipped'> => {
  const block = task.block ?? 'block-0a';
  try {
    const manifest = await readSourcesManifest(task.root, block);
    validateSourcesManifest(manifest);
    const plan = await planSourceFetch(task.root, manifest, block);
    return await fetchMissingSources(plan, manifest, task.tools);
  } catch (error) {
    process.stderr.write(
      `fetch-guide-video: skipped, ${block} sources not available (${errorText(error)})\n`,
    );
    return 'skipped';
  }
};

/**
 * Fetches the raw sources of a film (sources-manifest.json: recordings, voice-over) into the git-ignored
 * video/<block>/film/assets/. Files that already match the manifest are not touched.
 */
export const fetchSources = async (
  root = process.cwd(),
  downloadFile = download,
  block = 'block-0a',
): Promise<'present' | 'fetched' | 'skipped'> =>
  runSourcesFetch({ root, tools: { downloadFile, remove: removeDirectory }, block });

/** Every block that has a tracked sources-manifest.json, or block-0a alone so that a missing manifest is still reported. */
const hasSourcesManifest = async (root: string, name: string): Promise<boolean> => {
  try {
    await stat(resolve(root, sourcesManifestPath(name)));
    return true;
  } catch {
    return false;
  }
};

export const sourceBlocks = async (root: string): Promise<string[]> => {
  const dirs = await readdir(resolve(root, 'video'), { withFileTypes: true }).catch(() => []);
  const found: string[] = [];
  for (const dir of dirs)
    if (dir.isDirectory() && (await hasSourcesManifest(root, dir.name))) found.push(dir.name);
  return found.length > 0 ? found.sort() : ['block-0a'];
};
