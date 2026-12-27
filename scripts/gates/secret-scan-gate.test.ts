import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { promisify } from 'node:util';

import { fullSteps, gateSteps } from '../../.lefthook/pre-push/local-checks.ts';

/** Each of these needs the files the ones before it leave behind. */
const PREPARED_SCRIPTS: readonly string[] = ['media:fetch', 'video:prepare', 'lint', 'typecheck'];

const PROJECT_CHECK_SCRIPTS: readonly string[] = [
  'format',
  'layers',
  'ls-lint',
  'unused',
  'copies',
  'spell',
  'standards:verify',
  ...PREPARED_SCRIPTS,
];

const run = promisify(execFile);
const root = resolve(import.meta.dirname, '../..');

/** Exit status of `gitleaks dir` over a one-file directory. */
async function scan(text: string) {
  const dir = await mkdtemp(join(tmpdir(), 'secret-scan-'));
  try {
    await writeFile(join(dir, 'config.txt'), text);
    return await run('gitleaks', ['dir', '--no-banner', '--redact', dir], { timeout: 60_000 }).then(
      () => 0,
      (error: { code?: number | string }) => error.code ?? 1,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

await test('the tree scan fails on a synthetic token and passes on clean text', async () => {
  // Assembled at runtime so no scanner flags this source file.
  const token = 'ghp_' + 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bD1fH3jL5';
  assert.equal(await scan('nothing secret here\n'), 0);
  assert.notEqual(await scan(`token = ${token}\n`), 0);
});

const GATE = '.lefthook/pre-push/local-checks.ts';

await test('pre-push runs every project check and forwards refs on an empty commit and a branch push', async (t) => {
  // The project's own Lefthook and config in a scratch repository whose project scripts only record calls.
  const lefthook = join(root, 'node_modules/.bin/lefthook');
  const dir = await mkdtemp(join(tmpdir(), 'pre-push-gate-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const env = {
    ...process.env,
    GIT_DIR: undefined,
    GIT_INDEX_FILE: undefined,
    GIT_WORK_TREE: undefined,
  };
  const work = join(dir, 'work');
  const git = (...args: string[]) => run('git', args, { cwd: work, env });
  const remote = join(dir, 'remote.git');
  const gateLog = join(dir, 'gate.log');
  const projectLog = join(dir, 'project.log');
  await run('git', ['init', '-q', '--bare', remote], { env });
  await run('git', ['init', '-q', '-b', 'main', work], { env });
  await git('config', 'user.email', 'gate@example.invalid');
  await git('config', 'user.name', 'gate');
  await git('config', 'commit.gpgsign', 'false');
  await writeFile(join(work, 'lefthook.yml'), await readFile(join(root, 'lefthook.yml'), 'utf8'));
  const scripts = Object.fromEntries(
    PROJECT_CHECK_SCRIPTS.map((name) => [name, `node record-project.mjs ${name}`]),
  );
  await writeFile(join(work, 'package.json'), JSON.stringify({ type: 'module', scripts }));
  await writeFile(
    join(work, 'record-project.mjs'),
    [
      "import { appendFileSync } from 'node:fs';",
      `appendFileSync(${JSON.stringify(projectLog)}, \`\${process.argv[2]}\\n\`);`,
    ].join('\n'),
  );
  await mkdir(join(work, '.lefthook/pre-push'), { recursive: true });
  await writeFile(
    join(work, GATE),
    [
      "import { appendFileSync, readFileSync } from 'node:fs';",
      "const refs = readFileSync(0, 'utf8').trimEnd();",
      `appendFileSync(${JSON.stringify(gateLog)}, \`\${process.argv[2]}|\${process.argv[3]}|\${refs}\\n\`);`,
    ].join('\n'),
  );
  await git('add', '-A');
  await git('commit', '-qm', 'chore: start');
  await git('remote', 'add', 'origin', remote);
  await git('push', '-q', '-u', 'origin', 'main');

  const runHook = async (refs: string) => {
    const hook = run(lefthook, ['run', '--no-auto-install', 'pre-push', 'origin', remote], {
      cwd: work,
      env,
    });
    const stdin = hook.child.stdin;
    assert.ok(stdin);
    stdin.end(`${refs}\n`);
    const { stdout } = await hook;
    assert.doesNotMatch(stdout, /skip/u, stdout);
  };
  const projectLogLines = async () => (await readFile(projectLog, 'utf8')).trim().split('\n');
  const expectedScripts = [...PROJECT_CHECK_SCRIPTS].sort();
  const assertEveryCheckRan = async () => {
    const lines = await projectLogLines();
    assert.equal(lines[0], 'layers', 'it prepares the film files, so it runs before the others');
    assert.deepEqual(
      lines.filter((line) => PREPARED_SCRIPTS.includes(line)),
      PREPARED_SCRIPTS,
    );
    assert.deepEqual(lines.sort(), expectedScripts);
  };

  await git('commit', '-q', '--allow-empty', '-m', 'chore: no file changes');
  const [local, remoteHead] = (await git('rev-parse', 'HEAD', 'origin/main')).stdout
    .trim()
    .split('\n');
  const refs = `refs/heads/main ${local} refs/heads/main ${remoteHead}`;
  await runHook(refs);
  assert.equal(await readFile(gateLog, 'utf8'), `origin|${remote}|${refs}\n`);
  await assertEveryCheckRan();

  await writeFile(projectLog, '');
  await git('switch', '-q', '-c', 'feature/no-project-files');
  await writeFile(join(work, 'note.md'), '# Note\n');
  await git('add', 'note.md');
  await git('commit', '-qm', 'docs: add note');
  const branch = (await git('rev-parse', 'HEAD')).stdout.trim();
  const branchRefs = `refs/heads/feature/no-project-files ${branch} refs/heads/feature/no-project-files ${'0'.repeat(40)}`;
  await runHook(branchRefs);
  assert.equal(
    await readFile(gateLog, 'utf8'),
    `origin|${remote}|${refs}\norigin|${remote}|${branchRefs}\n`,
  );
  await assertEveryCheckRan();
});

await test('an up-to-date push (Git sends no ref lines) passes without checks', () => {
  // Git runs pre-push even when every ref is up to date and then sends nothing: nothing goes out.
  const result = spawnSync(process.execPath, [join(root, GATE), 'origin', 'remote.git'], {
    input: '',
    encoding: 'utf8',
    cwd: root,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /nothing to push/u);
});

await test('pre-push scans history and tree, full checks scan the artifact', () => {
  const lines = gateSteps('o', 'u').map((step) => step.argv.join(' '));
  for (const step of ['gitleaks git --no-banner --redact', 'node scripts/gates/key-scan.ts']) {
    assert.equal(lines.filter((line) => line === step).length, 1, step);
  }
  assert.equal(
    fullSteps(undefined).at(-1)?.argv.join(' '),
    'gitleaks dir --no-banner --redact dist',
  );
});

await test('push checks tracked names without a build, full checks include the site', () => {
  const check = (steps: ReturnType<typeof gateSteps>) =>
    steps
      .find((step) => step.argv.includes('scripts/gates/published/check-published-site.ts'))
      ?.argv.slice(-2);
  assert.deepEqual(check(gateSteps('o', 'u')), ['--sources-only', '.']);
  assert.deepEqual(check(fullSteps(undefined)), ['dist/site', '.']);
  assert.deepEqual(check(fullSteps('built')), ['built', '.']);
});

await test('pre-push forwards ref lines to both outgoing commit checks', () => {
  assert.deepEqual(
    gateSteps('o', 'u')
      .filter((step) => step.refs)
      .map((step) => step.argv.find((part) => part.endsWith('.ts'))),
    ['scripts/gates/corp-guard/corp-guard.ts', 'scripts/gates/repository/pre-push-commitlint.ts'],
  );
});

/** Exercise the actual history step without scanning the caller's checkout. */
const historyResult = (cwd: string, env: NodeJS.ProcessEnv) => {
  const gate = new URL('../../.lefthook/pre-push/local-checks.ts', import.meta.url).href;
  const source = [
    `import { gateSteps, runSteps } from ${JSON.stringify(gate)};`,
    "const history = gateSteps('', '').find(({argv}) => argv[0] === 'gitleaks' && argv[1] === 'git');",
    "if (!history) throw new Error('Missing history scan');",
    'process.exitCode = await runSteps([history], process.env);',
  ].join('\n');
  return spawnSync(process.execPath, ['--input-type=module', '--eval', source], {
    cwd,
    env,
    timeout: 60_000,
    stdio: ['ignore', 'ignore', 'pipe'],
    encoding: 'utf8',
  });
};

const historyStatus = (cwd: string, env: NodeJS.ProcessEnv) => historyResult(cwd, env).status;

/** The line gitleaks itself ends a clean scan with. */
const SUMMARY = 'echo "1:00AM INF no leaks found" >&2';

await test('the history gate explains launch and output failures', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'history-output-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const env = { ...process.env, PATH: cwd };
  const missing = historyResult(cwd, env);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /gitleaks.*ENOENT/u);
  const emit = async (bytes: number) => {
    await writeFile(
      join(cwd, 'gitleaks'),
      `#!/bin/sh\n/usr/bin/head -c ${bytes} /dev/zero\n${SUMMARY}\n`,
      {
        mode: 0o755,
      },
    );
    return historyResult(cwd, env);
  };
  const limit = 64 * 1024 * 1024;
  assert.equal((await emit(limit)).status, 0);
  const large = await emit(limit + 1);
  assert.equal(large.status, 1);
  assert.match(large.stderr, /maxBuffer/u);
});

await test('the history gate rejects incomplete scans and checks coloured diffs', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'history-gate-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const env = {
    ...process.env,
    GIT_DIR: undefined,
    GIT_INDEX_FILE: undefined,
    GIT_WORK_TREE: undefined,
  };
  const git = (...args: string[]) => run('git', args, { cwd, env });
  await git('init', '-q');
  await git('config', 'user.name', 'gate');
  await git('config', 'user.email', 'gate@example.invalid');
  await git('config', 'commit.gpgsign', 'false');
  const commit = async (text: string) => {
    await writeFile(join(cwd, 'sample.txt'), text);
    await git('add', 'sample.txt');
    await git('commit', '-qm', 'test: record sample');
  };
  await commit('plain text\n');
  const statuses = () =>
    ['color.ui', 'color.diff'].map((name) =>
      historyStatus(cwd, { ...env, GIT_CONFIG_PARAMETERS: `'${name}=always'` }),
    );
  assert.equal(historyStatus(cwd, env), 0);
  assert.deepEqual(statuses(), [0, 0]);
  const attributes = join(cwd, '.git/info/attributes');
  await writeFile(attributes, '* invalid!attribute\n');
  const warning = historyStatus(cwd, env);
  await rm(attributes);
  await commit('token = ghp_' + 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bD1fH3jL5\n');
  assert.deepEqual([warning, ...statuses()], [1, 1, 1]);
});

// Assembled at runtime so no scanner flags this source file.
const TOKEN = 'ghp_' + 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bD1fH3jL5';

/** The key check of every file of HEAD, as the gate starts it. */
const filesResult = (cwd: string, env: NodeJS.ProcessEnv) =>
  spawnSync(process.execPath, [join(root, 'scripts/gates/key-scan.ts')], {
    cwd,
    env,
    timeout: 60_000,
    encoding: 'utf8',
  });

const keyRepository = async (t: TestContext) => {
  const cwd = await mkdtemp(join(tmpdir(), 'key-gate-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };
  const git = (...args: string[]) => run('git', args, { cwd, env });
  await git('init', '-q');
  await git('config', 'user.name', 'gate');
  await git('config', 'user.email', 'gate@example.invalid');
  const commit = async () => {
    await git('add', '-A');
    await git('commit', '-qm', 'test: record sample');
  };
  await writeFile(join(cwd, 'plain.txt'), 'plain text\n');
  await writeFile(join(cwd, '.gitignore'), 'ignored.txt\n');
  await commit();
  /** Exit codes of the two scans; neither prints the key. */
  const codes = () => {
    const files = filesResult(cwd, env);
    const history = historyResult(cwd, env);
    assert.ok(!(files.stdout + files.stderr + history.stderr).includes(TOKEN), 'the key is shown');
    return { files: files.status, history: history.status };
  };
  return { cwd, env, commit, codes };
};

const BIG_LINES = 80_000;
const keyCases: readonly { name: string; file: string; text: string }[] = [
  { name: 'a new file', file: 'new.txt', text: `token = ${TOKEN}\n` },
  { name: 'a changed file', file: 'plain.txt', text: `plain text\ntoken = ${TOKEN}\n` },
  { name: 'a name with a space and Cyrillic', file: 'мой файл.txt', text: `token = ${TOKEN}\n` },
  {
    name: 'the end of a big file',
    file: 'big.txt',
    text: `${'an ordinary line of a big file\n'.repeat(BIG_LINES)}token = ${TOKEN}\n`,
  },
];

for (const { name, file, text } of keyCases) {
  await test(`both key checks stop a push with a key in ${name}`, async (t) => {
    const { cwd, commit, codes } = await keyRepository(t);
    assert.deepEqual(codes(), { files: 0, history: 0 });
    await writeFile(join(cwd, file), text);
    await commit();
    assert.deepEqual(codes(), { files: 1, history: 1 });
  });
}

await test('a key that a later commit of the same push removes is still found', async (t) => {
  const { cwd, commit, codes } = await keyRepository(t);
  await writeFile(join(cwd, 'gone.txt'), `token = ${TOKEN}\n`);
  await commit();
  await rm(join(cwd, 'gone.txt'));
  await commit();
  assert.deepEqual(codes(), { files: 0, history: 1 });
});

await test('the files are read whatever their attributes and links say, files outside Git are not', async (t) => {
  const { cwd, commit, codes } = await keyRepository(t);
  await writeFile(join(cwd, 'ignored.txt'), `token = ${TOKEN}\n`);
  assert.equal(codes().files, 0);
  await symlink(`token=${TOKEN}`, join(cwd, 'link'));
  await commit();
  assert.equal(codes().files, 1);
  await rm(join(cwd, 'link'));
  await writeFile(join(cwd, '.gitattributes'), 'data.txt -diff export-ignore\n');
  await writeFile(join(cwd, 'data.txt'), `token = ${TOKEN}\n`);
  await commit();
  assert.equal(codes().files, 1);
});

await test('a failure or a warning of the scanner stops both key checks', async (t) => {
  const { cwd, env } = await keyRepository(t);
  const bin = await mkdtemp(join(tmpdir(), 'key-gate-bin-'));
  t.after(() => rm(bin, { recursive: true, force: true }));
  const scanner = async (body: string) => {
    await writeFile(join(bin, 'gitleaks'), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
    const fake = { ...env, PATH: `${bin}:${process.env.PATH ?? ''}` };
    return [filesResult(cwd, fake).status, historyStatus(cwd, fake)];
  };
  assert.deepEqual(await scanner(SUMMARY), [0, 0]);
  // Exit code 0 is not enough: without the scanner's summary nothing shows that it read anything.
  assert.deepEqual(await scanner('exit 0'), [1, 1]);
  assert.deepEqual(await scanner('echo "1:00AM INF scanned ~10 bytes" >&2'), [1, 1]);
  assert.deepEqual(await scanner('echo "no leaks found"'), [1, 1]);
  assert.deepEqual(await scanner('exit 2'), [1, 1]);
  assert.deepEqual(await scanner('kill -9 $$'), [1, 1]);
  assert.deepEqual(await scanner('echo "1:00AM WRN partial scan" >&2'), [1, 1]);
  const colour = String.raw`printf '1:00AM \033[31mERR\033[0m skipped a file\n' >&2`;
  assert.deepEqual(await scanner(colour), [1, 1]);
});

await test('a submodule stops the key check of the files', async (t) => {
  const { cwd, env, codes } = await keyRepository(t);
  assert.equal(codes().files, 0);
  const git = (...args: string[]) => run('git', args, { cwd, env });
  const head = (await git('rev-parse', 'HEAD')).stdout.trim();
  await git('update-index', '--add', '--cacheinfo', `160000,${head},module`);
  await git('commit', '-qm', 'test: link a module');
  const { status, stderr } = filesResult(cwd, env);
  assert.equal(status, 1);
  assert.match(stderr, /unsupported Git tree entry: 160000 commit/u);
});

await test('a repository without readable files stops the key check of the files', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'key-gate-empty-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const env = { ...process.env, GIT_DIR: undefined, GIT_CEILING_DIRECTORIES: tmpdir() };
  assert.notEqual(filesResult(cwd, env).status, 0);
});
