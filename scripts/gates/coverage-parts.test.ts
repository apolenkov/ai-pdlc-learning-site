// Runs the parts and the merge on a small repository with a suite of seven test files.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { promisify } from 'node:util';

import { asCommandResult, type CommandResult } from '../lib/command-test-support.ts';
import { gitCommand, isolatedGitEnv } from '../lib/git-test-env.ts';
import { TEST_PARTS } from './coverage-parts.ts';

const run = promisify(execFile);
const root = resolve(import.meta.dirname, '../..');
const NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const PARTS = Array.from({ length: TEST_PARTS }, (_, index) => index + 1);

interface Project {
  dir: string;
  command: (file: string, args: string[], extra?: NodeJS.ProcessEnv) => Promise<CommandResult>;
  part: (part: number, extra?: NodeJS.ProcessEnv) => Promise<CommandResult>;
  merge: () => Promise<CommandResult>;
}

const createProject = async (t: TestContext): Promise<Project> => {
  const dir = await mkdtemp(join(tmpdir(), 'coverage-parts-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, 'scripts'));
  const suite = `node --test \${TEST_SHARD:+--test-shard=$TEST_SHARD} --test-reporter=spec "scripts/*.test.ts"`;
  const files: Record<string, string> = {
    '.gitignore': 'coverage/\n',
    'package.json': JSON.stringify({ type: 'module', scripts: { 'test:suite': suite } }),
  };
  for (const name of NAMES) {
    files[`scripts/${name}.ts`] = `export const ${name} = (n: number) => n * 2;\n`;
    files[`scripts/${name}.test.ts`] = [
      "import assert from 'node:assert/strict';",
      "import test from 'node:test';",
      `import { ${name} } from './${name}.ts';`,
      `test('file ${name}', () => assert.equal(${name}(2), process.env.BREAK === '${name}' ? 0 : 4));`,
      '',
    ].join('\n');
  }
  for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text);
  gitCommand(dir, 'init', '-q');
  gitCommand(dir, 'config', 'user.email', 'test@example.invalid');
  gitCommand(dir, 'config', 'user.name', 'Test');
  gitCommand(dir, 'add', '.');
  gitCommand(dir, 'commit', '-qm', 'test: initial');
  // The outer runner's test context would make the inner node --test report to it.
  const env = isolatedGitEnv();
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const command: Project['command'] = (file, args, extra = {}) =>
    asCommandResult(run(file, args, { cwd: dir, env: { ...env, ...extra }, timeout: 60_000 }));
  const parts = join(root, 'scripts/gates/coverage-parts.ts');
  return {
    dir,
    command,
    part: (part, extra) => command('node', [parts, 'run', String(part)], extra),
    merge: () => command('node', [parts, 'merge']),
  };
};

const runAll = async (project: Project): Promise<string[]> => {
  const outputs: string[] = [];
  for (const part of PARTS) {
    const result = await project.part(part);
    assert.equal(result.status, 0, result.output);
    outputs.push(result.output);
  }
  return outputs;
};

await test('the parts run every test file once, and the floor covers their data together', async (t) => {
  const project = await createProject(t);
  const outputs = await runAll(project);
  const dealt = outputs.map((output) =>
    [...output.matchAll(/file ([a-g]) \(/gu)].map((match) => match[1] ?? ''),
  );
  assert.ok(
    dealt.every((names) => names.length > 0),
    'every part has files',
  );
  assert.deepEqual(dealt.flat().sort(), NAMES);

  const merged = await project.merge();
  assert.equal(merged.status, 0, merged.output);
  const report = (data: string) =>
    project.command('node', [
      join(root, 'node_modules/c8/bin/c8.js'),
      'report',
      '--config',
      join(root, '.c8rc.json'),
      '--temp-directory',
      data,
    ]);
  const together = await report('coverage/parts/merged');
  assert.equal(together.status, 0, together.output);
  for (const name of NAMES) {
    assert.match(together.output, new RegExp(`\\b${name}\\.ts\\s*\\|\\s*100\\b`, 'u'));
  }
  const alone = await report('coverage/parts/1/raw');
  assert.notEqual(alone.status, 0, 'one part alone stays below the floor');
  assert.match(alone.output, /does not meet global threshold/u);
});

await test('the merge refuses a missing part, a failed part, another commit and a dirty tree', async (t) => {
  const project = await createProject(t);
  const refused = async (reason: RegExp) => {
    const result = await project.merge();
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, reason);
  };
  await refused(/no data of part tests-1: it did not run or it failed/u);
  await runAll(project);
  assert.equal((await project.merge()).status, 0);

  // The second file of the sorted list belongs to the second part; its earlier data must go.
  assert.notEqual((await project.part(2, { BREAK: 'b' })).status, 0);
  await refused(/no data of part tests-2: it did not run or it failed/u);

  await writeFile(join(project.dir, 'new.txt'), 'new\n');
  assert.equal((await project.part(2)).status, 0);
  await refused(/the tree has uncommitted changes/u);
  await rm(join(project.dir, 'new.txt'));
  await refused(/part tests-2 is from [0-9a-f]+ with uncommitted changes/u);

  assert.equal((await project.part(2)).status, 0);
  assert.equal((await project.merge()).status, 0);
  gitCommand(project.dir, 'commit', '--allow-empty', '-qm', 'test: next');
  await refused(/part tests-3 is from [0-9a-f]+, not from commit [0-9a-f]+/u);
});

await test('an unknown command or part number is refused', async (t) => {
  const project = await createProject(t);
  for (const part of [0, TEST_PARTS + 1]) {
    const result = await project.part(part);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /use «run <1-3>» or «merge»/u);
  }
});
