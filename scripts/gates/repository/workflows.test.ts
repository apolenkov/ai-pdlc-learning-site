import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';

import { isMap, isScalar, isSeq, parseDocument } from 'yaml';

const ROOT = resolve(import.meta.dirname, '../../..');
const WORKFLOWS = join(ROOT, '.github/workflows');
const EVENT_CONDITION = /github\.event_name/u;
const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const document = async (path: string) => parseDocument(await readFile(join(ROOT, path), 'utf8'));

const assertNoEventCondition = (value: unknown, label: string): void => {
  assert.doesNotMatch(text(value), EVENT_CONDITION, label);
};

const workflowFiles = async (): Promise<string[]> =>
  (await readdir(WORKFLOWS)).filter((name) => name.endsWith('.yml')).sort();

const WEEKLY_SCAN = 'codeql.yml';
const WEEKLY_SCAN_CRON = '37 4 * * 1';

const assertTriggers = (workflow: ReturnType<typeof parseDocument>, file: string): void => {
  assert.ok(isMap(workflow.contents), file);
  const triggers: unknown = workflow.get('on');
  assert.ok(isMap(triggers), file);
  if (file !== WEEKLY_SCAN) {
    assert.deepEqual(
      triggers.items.map((pair) => (isScalar(pair.key) ? String(pair.key.value) : '')),
      ['workflow_dispatch'],
      `${file}: only manual dispatch`,
    );
    return;
  }
  assert.deepEqual(
    triggers.items.map((pair) => (isScalar(pair.key) ? String(pair.key.value) : '')).sort(),
    ['schedule', 'workflow_dispatch'],
    `${file}: manual dispatch and the weekly scan`,
  );
  const schedule = triggers.get('schedule');
  assert.ok(isSeq(schedule), `${file}: schedule is a list`);
  assert.equal(schedule.items.length, 1, `${file}: exactly one scheduled start`);
  const entry = schedule.items[0];
  assert.ok(isMap(entry), `${file}: the schedule entry is a map`);
  assert.equal(entry.get('cron'), WEEKLY_SCAN_CRON, `${file}: weekly cron`);
};

await test('workflows start only by manual dispatch, except the weekly scan', async () => {
  const files = await workflowFiles();
  assert.ok(files.length >= 4, `workflows found: ${files.join(', ')}`);
  for (const file of files) {
    assertTriggers(await document(`.github/workflows/${file}`), file);
  }
});

await test('a foreign workflow with a schedule fails the trigger check', () => {
  const foreign = parseDocument(
    'name: Foreign\non:\n  schedule:\n    - cron: "37 4 * * 1"\n  workflow_dispatch:\n',
  );
  assert.throws(() => {
    assertTriggers(foreign, 'foreign.yml');
  }, /only manual dispatch/u);
});

await test('workflow steps carry no dead event conditions', async () => {
  for (const file of await workflowFiles()) {
    const workflow = await document(`.github/workflows/${file}`);
    const jobs = workflow.get('jobs');
    assert.ok(isMap(jobs), file);
    for (const { key, value: job } of jobs.items) {
      assert.ok(isMap(job), `${file}: ${String(key)}`);
      const name = String(key);
      assertNoEventCondition(job.get('if'), `${file}: ${name}`);
      const steps = job.get('steps');
      if (!isSeq(steps)) continue;
      for (const step of steps.items) {
        if (!isMap(step)) continue;
        assertNoEventCondition(step.get('if'), `${file}: ${name}`);
      }
    }
  }
});

await test('manual source checks enforce contributor language', async () => {
  const workflow = await document('.github/workflows/checks.yml');
  const steps = workflow.getIn(['jobs', 'source-checks', 'steps']);
  assert.ok(isSeq(steps));
  assert.ok(steps.items.some((step) => isMap(step) && step.get('run') === 'npm run lang:check'));
});

const readCommitRangeStep = async (): Promise<string> => {
  const workflow = await document('.github/workflows/checks.yml');
  const inputs = workflow.getIn(['on', 'workflow_dispatch', 'inputs']);
  assert.ok(isMap(inputs));
  for (const name of ['from', 'to']) {
    const input: unknown = inputs.get(name);
    assert.ok(isMap(input), name);
    assert.equal(input.get('required'), true, `${name} is required`);
    assert.equal(input.get('type'), 'string', `${name} is a string`);
  }
  const steps = workflow.getIn(['jobs', 'source-checks', 'steps']);
  assert.ok(isSeq(steps));
  const commitlint = steps.items.find(
    (step) => isMap(step) && text(step.get('name')).startsWith('Commit messages'),
  );
  assert.ok(isMap(commitlint), 'commit message step exists');
  assert.equal(commitlint.get('if'), undefined, 'no dead event condition');
  assert.equal(commitlint.getIn(['env', 'FROM_SHA']), '${{ inputs.from }}');
  assert.equal(commitlint.getIn(['env', 'TO_SHA']), '${{ inputs.to }}');
  const mutation = workflow.getIn(['jobs', 'mutation']);
  assert.ok(isMap(mutation));
  assert.equal(mutation.get('if'), undefined, 'mutation has no always-true condition');
  const run = text(commitlint.get('run'));
  assert.ok(run.includes('scripts/gates/repository/pre-push-commitlint.ts'), run);
  return run;
};

const cleanEnvironment = (extra: Record<string, string>): NodeJS.ProcessEnv => {
  const retained = Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'));
  return { ...Object.fromEntries(retained), ...extra };
};

interface RangeRepository {
  root: string;
  commit: (message: string) => string;
}

const makeRangeRepository = async (t: TestContext): Promise<RangeRepository> => {
  const root = await mkdtemp(join(tmpdir(), 'workflow-commit-range-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'scripts/gates/repository'), { recursive: true });
  for (const file of [
    'scripts/gates/repository/pre-push-commitlint.ts',
    'commitlint.config.ts',
    'package.json',
  ]) {
    await copyFile(join(ROOT, file), join(root, file));
  }
  await symlink(join(ROOT, 'node_modules'), join(root, 'node_modules'), 'dir');
  const env = cleanEnvironment({
    GIT_AUTHOR_NAME: 'test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  });
  const git = (args: string[]): string => {
    const result = spawnSync('git', args, { cwd: root, env, encoding: 'utf8' });
    assert.equal(result.status, 0, `git ${args[0] ?? ''}: ${result.stderr}`);
    return result.stdout.trim();
  };
  git(['init', '-q', '-b', 'main']);
  git(['config', 'commit.gpgsign', 'false']);
  git(['config', 'core.hooksPath', join(root, 'no-hooks')]);
  const commit = (message: string): string => {
    git(['commit', '-q', '--allow-empty', '-m', message]);
    return git(['rev-parse', 'HEAD']);
  };
  return { root, commit };
};

const runRangeStep = (options: { root: string; run: string; from: string; to: string }) =>
  spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', options.run], {
    cwd: options.root,
    env: cleanEnvironment({ FROM_SHA: options.from, TO_SHA: options.to }),
    encoding: 'utf8',
  });

interface RangeCase {
  name: string;
  from: string;
  to: string;
  accepted: boolean;
  error?: RegExp;
}

await test('checks workflow validates both commit range inputs and runs commitlint on the range', async (t) => {
  const run = await readCommitRangeStep();
  const repo = await makeRangeRepository(t);
  const first = repo.commit('docs(repo): first change');
  const second = repo.commit('fix(site): second change');
  const invalid = repo.commit('not a conventional message');
  const cases: RangeCase[] = [
    { name: 'valid range', from: first, to: second, accepted: true },
    {
      name: 'unknown from',
      from: 'no-such-from',
      to: second,
      accepted: false,
      error: /Unknown from commit/u,
    },
    {
      name: 'unknown to',
      from: first,
      to: 'no-such-to',
      accepted: false,
      error: /Unknown to commit/u,
    },
    {
      name: 'empty range',
      from: second,
      to: second,
      accepted: false,
      error: /Empty commit range/u,
    },
    {
      name: 'reversed range',
      from: second,
      to: first,
      accepted: false,
      error: /Empty commit range/u,
    },
    {
      name: 'invalid commit message',
      from: second,
      to: invalid,
      accepted: false,
    },
  ];
  for (const item of cases) {
    await t.test(item.name, () => {
      const result = runRangeStep({
        root: repo.root,
        run,
        from: item.from,
        to: item.to,
      });
      assert.ifError(result.error);
      assert.equal(result.status === 0, item.accepted, result.stdout + result.stderr);
      if (item.error) assert.match(result.stderr, item.error);
    });
  }
});

await test('the Pages workflow keeps the build job name', async () => {
  const workflow = await document('.github/workflows/pages.yml');
  const jobs = workflow.get('jobs');
  assert.ok(isMap(jobs));
  const names = jobs.items.map((pair) => (isScalar(pair.key) ? String(pair.key.value) : ''));
  assert.ok(names.includes('build'), 'the job that builds the site is named build');
  const build = jobs.get('build');
  assert.ok(isMap(build));
  assert.equal(build.get('if'), undefined);
});

await test('Pages publication tests use the result reporter and measured minimum', async () => {
  const workflow = await document('.github/workflows/pages.yml');
  const steps = workflow.getIn(['jobs', 'build', 'steps']);
  assert.ok(isSeq(steps));
  const step = steps.items.find((item) => isMap(item) && item.get('name') === 'Publication tests');
  assert.ok(isMap(step));
  assert.equal(step.getIn(['env', 'TEST_MIN_EXECUTED']), '45');
  const run = text(step.get('run'));
  assert.match(run, /--test-reporter=\.\/scripts\/gates\/test-run-reporter\.ts/u);
  for (const file of [
    'scripts/site/build/build-learning-pages.test.ts',
    'scripts/gates/published/site-requests.test.ts',
    'scripts/site/build/pages/pages-publication.test.ts',
  ])
    assert.ok(run.includes(file), file);
});
