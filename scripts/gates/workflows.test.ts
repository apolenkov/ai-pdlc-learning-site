import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { isMap, isScalar, isSeq, parse, parseDocument } from 'yaml';

import { gateSteps } from '../../.lefthook/pre-push/local-checks.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const WORKFLOWS = join(ROOT, '.github/workflows');
const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const document = async (path: string) => parseDocument(await readFile(join(ROOT, path), 'utf8'));

await test('no workflow starts on a pull request, push or schedule', async () => {
  const files = (await readdir(WORKFLOWS)).filter((name) => name.endsWith('.yml')).sort();
  assert.ok(files.length >= 4, `workflows found: ${files.join(', ')}`);
  for (const file of files) {
    const workflow = await document(`.github/workflows/${file}`);
    assert.ok(isMap(workflow.contents), file);
    const triggers = workflow.get('on');
    assert.ok(isMap(triggers), file);
    assert.deepEqual(
      triggers.items.map((pair) => (isScalar(pair.key) ? String(pair.key.value) : '')),
      ['workflow_dispatch'],
      `${file}: only manual dispatch`,
    );
  }
});

await test('workflow steps carry no dead event conditions', async () => {
  const files = (await readdir(WORKFLOWS)).filter((name) => name.endsWith('.yml'));
  for (const file of files) {
    const workflow = await document(`.github/workflows/${file}`);
    const jobs = workflow.get('jobs');
    assert.ok(isMap(jobs), file);
    for (const { key, value: job } of jobs.items) {
      assert.ok(isMap(job), `${file}: ${String(key)}`);
      const name = String(key);
      assert.doesNotMatch(text(job.get('if')), /github\.event_name/u, `${file}: ${name}`);
      const steps = job.get('steps');
      if (!isSeq(steps)) continue;
      for (const step of steps.items) {
        if (!isMap(step)) continue;
        const condition = text(step.get('if'));
        assert.doesNotMatch(condition, /github\.event_name/u, `${file}: ${name}`);
      }
    }
  }
});

await test('checks workflow passes the commit range explicitly', async () => {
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
  const run = text(commitlint.get('run'));
  assert.ok(
    run.includes(
      `printf 'refs/heads/check %s refs/heads/from %s\\n' "$TO_SHA" "$FROM_SHA" | node scripts/gates/pre-push-commitlint.ts`,
    ),
    run,
  );
  const mutation = workflow.getIn(['jobs', 'mutation']);
  assert.ok(isMap(mutation));
  assert.equal(mutation.get('if'), undefined, 'mutation has no always-true condition');
});

await test('the Pages workflow keeps the build job name', async () => {
  const workflow = await document('.github/workflows/pages.yml');
  const jobs = workflow.get('jobs');
  assert.ok(isMap(jobs));
  const names = jobs.items.map((pair) => (isScalar(pair.key) ? String(pair.key.value) : ''));
  assert.ok(names.includes('build'), 'the required status job is named build');
  const build = jobs.get('build');
  assert.ok(isMap(build));
  assert.equal(build.get('if'), undefined);
});

await test('the hooks check the explicit commit message or Git refs', async () => {
  const config: unknown = parse(await readFile(join(ROOT, 'lefthook.yml'), 'utf8'));
  assert.ok(record(config));
  const jobs = (section: string): unknown[] => {
    const value = config[section];
    assert.ok(record(value) && Array.isArray(value['jobs']), section);
    return value['jobs'];
  };
  const named = (section: string, name: string): Record<string, unknown> => {
    const found = jobs(section).find((job) => record(job) && job['name'] === name);
    assert.ok(record(found), `${section}/${name}`);
    return found;
  };
  const commitlint = named('commit-msg', 'commitlint');
  assert.equal(commitlint['run'], 'npx commitlint --edit {1}');
  const prePush = named('pre-push', 'local-checks');
  assert.equal(prePush['use_stdin'], true);
  assert.equal(prePush['script'], 'local-checks.ts');
  const steps = gateSteps('origin', 'address');
  assert.deepEqual(steps.at(-1), {
    argv: ['node', 'scripts/gates/pre-push-commitlint.ts', 'origin', 'address'],
    refs: true,
  });
});
