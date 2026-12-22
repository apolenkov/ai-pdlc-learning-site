import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const isolatedProject = async (t: TestContext) => {
  await mkdir(join(ROOT, '.cache'), { recursive: true });
  const project = await mkdtemp(join(ROOT, '.cache', 'quality-gate-'));
  t.after(() => rm(project, { recursive: true, force: true }));
  await mkdir(join(project, 'standards'));
  for (const name of [
    'package.json',
    'eslint.config.ts',
    'standards/test-syntax.ts',
    'tsconfig.base.json',
    'tsconfig.eslint.json',
    '.prettierrc.json',
    '.prettierignore',
  ]) {
    await copyFile(join(ROOT, name), join(project, name));
  }
  await symlink(join(ROOT, 'node_modules'), join(project, 'node_modules'), 'dir');
  await mkdir(join(project, 'scripts'));
  return project;
};

const runTool = (project: string, binary: string, args: string[]) => {
  const result = spawnSync(
    process.execPath,
    ['--experimental-strip-types', resolve(ROOT, 'node_modules', binary), ...args],
    {
      cwd: project,
      encoding: 'utf8',
      timeout: 120_000,
    },
  );
  assert.ifError(result.error);
  return result;
};

const testImport = "import test from 'node:test';\n";
const restricted = 'no-restricted-syntax';
const cases = [
  ['normal.test', testImport + "await test('normal', t => t.assert.equal(1 + 1, 2));", null],
  ['todo.test', testImport + "await test('pending', t => t.todo());", restricted],
  ['conditional.test', testImport + "if (process.env.CI) await test('ci', () => {});", restricted],
  ['only.test', testImport + "await test.only('focused', () => {});", restricted],
  ['skip.test', testImport + "await test('missing', t => t.skip());", restricted],
  ['safe', 'export const total = 1;\n', null],
  [
    'unsafe',
    'const value = JSON.parse("1"); console.log(value);\n',
    '@typescript-eslint/no-unsafe-assignment',
  ],
  ['floating', 'Promise.resolve(1);\n', '@typescript-eslint/no-floating-promises'],
  [
    'floating-subtest',
    "import test from 'node:test';\nawait test('parent', t => { t.test('child', () => {}); });\n",
    '@typescript-eslint/no-floating-promises',
  ],
  [
    // Keep the attempted disable in the fixture to prove inline directives cannot bypass lint.
    'bypass',
    '/* eslint-disable @typescript-eslint/no-floating-promises */\nPromise.resolve(1);\n',
    '@typescript-eslint/no-floating-promises',
  ],
  [
    'complexity',
    `export function choose(value: number) {\n${Array.from({ length: 20 }, (_, index) => `if (value === ${index}) return ${index};`).join('\n')}\nreturn -1;\n}\n`,
    'complexity',
  ],
  [
    'function',
    `export function long() {\n${'console.log(1);\n'.repeat(100)}}\n`,
    'max-lines-per-function',
  ],
  ['file', '// source line\n'.repeat(501), 'max-lines'],
] as const;

// Lints the fixtures with the repository config and returns the error rules of each file.
const lintRules = (project: string, paths: string[]) => {
  const result = runTool(project, 'eslint/bin/eslint.js', [
    '--flag',
    'unstable_native_nodejs_ts_config',
    '--max-warnings',
    '0',
    '--format',
    'json',
    ...paths,
  ]);
  assert.equal(result.status, 1, result.stderr);
  const parsed: unknown = JSON.parse(result.stdout);
  assert.ok(Array.isArray(parsed));
  const rows: unknown[] = parsed;
  const rulesByFile = new Map<string, string[]>();
  for (const row of rows) {
    assert.ok(row !== null && typeof row === 'object');
    assert.ok('filePath' in row && typeof row.filePath === 'string');
    assert.ok('messages' in row && Array.isArray(row.messages));
    const messages: unknown[] = row.messages;
    const rules: string[] = [];
    for (const message of messages) {
      assert.ok(message !== null && typeof message === 'object');
      assert.equal('fatal' in message ? message.fatal : false, false, JSON.stringify(message));
      if ('severity' in message && message.severity === 2) {
        assert.ok('ruleId' in message && typeof message.ruleId === 'string');
        rules.push(message.ruleId);
      }
    }
    rulesByFile.set(row.filePath, rules);
  }
  return rulesByFile;
};

await test('lint rejects semantic errors, limit violations and inline bypass while accepting safe code', async (t) => {
  const project = await isolatedProject(t);
  const directory = join(project, 'scripts');

  const paths: string[] = [];
  for (const [name, source] of cases) {
    const path = join(directory, `${name}.ts`);
    await writeFile(path, source);
    paths.push(path);
  }
  const rulesByFile = lintRules(project, paths);
  for (const [name, , expectedRule] of cases) {
    const path = join(directory, `${name}.ts`);
    assert.ok(rulesByFile.has(path), `${name}: fixture must be included`);
    const rules = rulesByFile.get(path) ?? [];
    if (expectedRule) assert.ok(rules.includes(expectedRule), `${name}: missing ${expectedRule}`);
    else assert.deepEqual(rules, [], 'safe source must pass');
  }
});

// Every root directory that holds tests; stages/ folders carry their own configurations.
const testDirectories = [
  'scripts',
  'video/block-0/film/assets/rec',
  'standards/sdlc-analysis-standard/checks',
];
const assertImport = "import assert from 'node:assert/strict';\n";
const weakTests = [
  ['good', assertImport + testImport + "await test('sum', () => assert.equal(1 + 1, 2));\n", null],
  [
    'duplicate-title',
    assertImport +
      testImport +
      "await test('same', () => assert.equal(1 + 1, 2));\nawait test('same', () => assert.equal(2 + 2, 4));\n",
    'sonarjs/no-duplicate-test-title',
  ],
  [
    'no-assertion',
    assertImport +
      testImport +
      "await test('sum', () => assert.equal(1 + 1, 2));\nawait test('idle', () => String(1));\n",
    'sonarjs/assertions-in-tests',
  ],
  [
    'trivial',
    assertImport + testImport + "await test('trivial', () => assert.ok(true));\n",
    'sonarjs/no-trivial-assertions',
  ],
  // The next files import no assertion library.
  ['empty', testImport + "await test('empty', () => {});\n", restricted],
  ['comment', testImport + "await test('later', () => {\n  // nothing yet\n});\n", restricted],
  [
    'options',
    testImport + "await test('slow', { timeout: 5 }, async () => {\n  // nothing yet\n});\n",
    restricted,
  ],
  [
    'each',
    'declare const it: { each(values: number[]): (title: string, body: () => void) => Promise<void> };\n' +
      "await it.each([1])('later %s', () => {});\n",
    restricted,
  ],
  [
    'subtest',
    testImport +
      "await test('outer', async t => {\n  t.assert.ok(process.env);\n  await t.test('inner', () => {});\n});\n",
    restricted,
  ],
] as const;

await test('lint rejects duplicate, empty and trivial tests in every test directory', async (t) => {
  const project = await isolatedProject(t);
  const fixtures: { path: string; expectedRule: string | null }[] = [];
  for (const directory of testDirectories) {
    await mkdir(join(project, directory), { recursive: true });
    for (const [name, source, expectedRule] of weakTests) {
      const path = join(project, directory, `${name}.test.ts`);
      await writeFile(path, source);
      fixtures.push({ path, expectedRule });
    }
  }
  const rulesByFile = lintRules(
    project,
    fixtures.map(({ path }) => path),
  );
  for (const { path, expectedRule } of fixtures) {
    assert.ok(rulesByFile.has(path), `${path}: fixture must be included`);
    assert.deepEqual(rulesByFile.get(path), expectedRule ? [expectedRule] : [], path);
  }
});

await test('format check accepts formatted source and rejects a real formatting violation', async (t) => {
  const project = await isolatedProject(t);
  const directory = join(project, 'scripts');
  const path = join(directory, 'format.ts');
  await writeFile(path, "export const label = 'ready';\n");
  const clean = runTool(project, 'prettier/bin/prettier.cjs', ['--check', path]);
  assert.equal(clean.status, 0, clean.stderr);
  await writeFile(path, 'export  const label="ready"');
  const invalid = runTool(project, 'prettier/bin/prettier.cjs', ['--check', path]);
  assert.equal(invalid.status, 1, invalid.stderr);
  assert.match(invalid.stdout + invalid.stderr, /Code style issues found/u);
});
