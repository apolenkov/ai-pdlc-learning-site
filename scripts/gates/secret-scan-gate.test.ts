import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { parse, stringify } from 'yaml';
import { fullSteps, gateSteps } from '../../.lefthook/pre-push/local-checks.ts';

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

await test('pre-push runs the gate with the refs Git sends, also for a push of an empty commit', async (t) => {
  // The project's own Lefthook and config in a scratch repository whose gate script only records what it gets.
  const lefthook = join(root, 'node_modules/.bin/lefthook');
  const dir = await mkdtemp(join(tmpdir(), 'pre-push-gate-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const env = {
    ...process.env,
    GIT_DIR: undefined,
    GIT_INDEX_FILE: undefined,
    GIT_WORK_TREE: undefined,
  };
  const git = (...args: string[]) => run('git', args, { cwd: join(dir, 'work'), env });
  await run('git', ['init', '-q', '--bare', join(dir, 'remote.git')], { env });
  await run('git', ['init', '-q', '-b', 'main', join(dir, 'work')], { env });
  await git('config', 'user.email', 'gate@example.invalid');
  await git('config', 'user.name', 'gate');
  await git('config', 'commit.gpgsign', 'false');
  // The project checks of a push run in the real repository; this fixture keeps only the ref-forwarding job.
  const config: unknown = parse(await readFile(join(root, 'lefthook.yml'), 'utf8'));
  assert.ok(config !== null && typeof config === 'object' && 'pre-push' in config);
  const prePush: unknown = config['pre-push'];
  assert.ok(prePush !== null && typeof prePush === 'object' && 'jobs' in prePush);
  const jobs: unknown = prePush.jobs;
  assert.ok(Array.isArray(jobs));
  const gateJobs = jobs.filter(
    (job: unknown) =>
      job !== null && typeof job === 'object' && 'name' in job && job.name === 'local-checks',
  );
  assert.ok(gateJobs.length > 0);
  await writeFile(join(dir, 'work/lefthook.yml'), stringify({ 'pre-push': { jobs: gateJobs } }));
  await mkdir(join(dir, 'work/.lefthook/pre-push'), { recursive: true });
  await writeFile(
    join(dir, 'work', GATE),
    [
      "import { appendFileSync, readFileSync } from 'node:fs';",
      "const refs = readFileSync(0, 'utf8').trimEnd();",
      `appendFileSync(${JSON.stringify(join(dir, 'gate.log'))}, \`\${process.argv[2]}|\${process.argv[3]}|\${refs}\\n\`);`,
    ].join('\n'),
  );
  await git('add', '-A');
  await git('commit', '-qm', 'chore: start');
  await git('remote', 'add', 'origin', join(dir, 'remote.git'));
  await git('push', '-q', '-u', 'origin', 'main');
  await git('commit', '-q', '--allow-empty', '-m', 'chore: no file changes');
  const [local, remote] = (await git('rev-parse', 'HEAD', 'origin/main')).stdout.trim().split('\n');
  const refs = `refs/heads/main ${local} refs/heads/main ${remote}`;
  // What the installed hook does: Lefthook gets Git's arguments and the ref lines on stdin.
  const hook = run(
    lefthook,
    ['run', '--no-auto-install', 'pre-push', 'origin', join(dir, 'remote.git')],
    {
      cwd: join(dir, 'work'),
      env,
    },
  );
  hook.child.stdin!.end(`${refs}\n`);
  const { stdout } = await hook;
  assert.doesNotMatch(stdout, /skip/u, stdout);
  assert.equal(
    await readFile(join(dir, 'gate.log'), 'utf8'),
    `origin|${join(dir, 'remote.git')}|${refs}\n`,
  );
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
  for (const step of ['gitleaks git --no-banner --redact', 'gitleaks dir --no-banner --redact .']) {
    assert.ok(lines.includes(step), step);
  }
  assert.equal(lines.filter((line) => line.startsWith('gitleaks ')).length, 2);
  assert.equal(
    fullSteps(undefined).at(-1)?.argv.join(' '),
    'gitleaks dir --no-banner --redact dist',
  );
});

await test('push checks tracked names without a build, full checks include the site', () => {
  const check = (steps: ReturnType<typeof gateSteps>) =>
    steps
      .find((step) => step.argv.includes('scripts/gates/check-published-site.ts'))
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
    ['scripts/gates/corp-guard.ts', 'scripts/gates/pre-push-commitlint.ts'],
  );
});
