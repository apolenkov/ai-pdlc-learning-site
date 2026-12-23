import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const isolatedProject = async (t: TestContext) => {
  await mkdir(join(ROOT, '.cache'), { recursive: true });
  const project = await mkdtemp(join(ROOT, '.cache', 'quality-gate-'));
  t.after(() => rm(project, { recursive: true, force: true }));
  await mkdir(join(project, 'standards'));
  for (const name of [
    'package.json',
    '.gitignore',
    'eslint.config.ts',
    'standards.local.json',
    'standards/eslint.ts',
    'standards/layout.ts',
    'standards/test-syntax.ts',
    'standards/tsconfig-base.json',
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
  const result = spawnSync(process.execPath, [resolve(ROOT, 'node_modules', binary), ...args], {
    cwd: project,
    encoding: 'utf8',
    timeout: 120_000,
  });
  assert.ifError(result.error);
  return result;
};

const testImport = "import test from 'node:test';\n";
const restricted = 'no-restricted-syntax';
const cases = [
  [
    'normal.test',
    testImport + "await test('normal', (t) => { t.assert.equal(Number(process.env.VALUE), 2); });",
    null,
  ],
  ['todo.test', testImport + "await test('pending', t => t.todo());", restricted],
  ['conditional.test', testImport + "if (process.env.CI) await test('ci', () => {});", restricted],
  [
    'only.test',
    testImport +
      "await test.only('focused', (t) => { t.assert.equal(Number(process.env.VALUE), 2); });",
    restricted,
  ],
  ['skip.test', testImport + "await test('missing', t => t.skip());", restricted],
  ['safe', 'export const total = 1;\n', null],
  [
    'module-let',
    'let count = 0;\nexport const value = (): number => {\n  count += 1;\n  return count;\n};\n',
    'functional/no-let',
  ],
  [
    'magic-number',
    'export const scale = (value: number): number => value * 13;\n',
    '@typescript-eslint/no-magic-numbers',
  ],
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

// Lints the fixtures with the config of the project and returns the errors of each file.
const lintErrors = (project: string, paths: string[]) => {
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
  const errorsByFile = new Map<string, { ruleId: string; message: string }[]>();
  for (const row of rows) {
    assert.ok(row !== null && typeof row === 'object');
    assert.ok('filePath' in row && typeof row.filePath === 'string');
    assert.ok('messages' in row && Array.isArray(row.messages));
    const messages: unknown[] = row.messages;
    const errors: { ruleId: string; message: string }[] = [];
    for (const message of messages) {
      assert.ok(message !== null && typeof message === 'object');
      assert.equal('fatal' in message ? message.fatal : false, false, JSON.stringify(message));
      if ('severity' in message && message.severity === 2) {
        assert.ok('ruleId' in message && typeof message.ruleId === 'string');
        assert.ok('message' in message && typeof message.message === 'string');
        errors.push({ ruleId: message.ruleId, message: message.message });
      }
    }
    errorsByFile.set(row.filePath, errors);
  }
  return errorsByFile;
};

const lintRules = (project: string, paths: string[]) =>
  new Map(
    [...lintErrors(project, paths)].map(([path, errors]) => [
      path,
      errors.map(({ ruleId }) => ruleId),
    ]),
  );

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
const measured = 'assert.equal(Number(process.env.VALUE), 2);';
const weakTests = [
  ['good', assertImport + testImport + `await test('sum', () => {\n  ${measured}\n});\n`, null],
  [
    'duplicate-title',
    assertImport +
      testImport +
      `await test('same', () => {\n  ${measured}\n});\nawait test('same', () => {\n  ${measured}\n});\n`,
    ['node-test/no-identical-title', 'sonarjs/no-duplicate-test-title'],
  ],
  [
    'no-assertion',
    assertImport +
      testImport +
      `await test('sum', () => {\n  ${measured}\n});\nawait test('idle', () => {\n  console.log(Number(process.env.VALUE));\n});\n`,
    'sonarjs/assertions-in-tests',
  ],
  [
    'trivial',
    assertImport + testImport + "await test('trivial', () => {\n  assert.ok(true);\n});\n",
    ['node-test/no-constant-assertion', 'sonarjs/no-trivial-assertions'],
  ],
  // The next files import no assertion library.
  [
    'empty',
    testImport + "await test('empty', () => {});\n",
    [
      '@typescript-eslint/no-empty-function',
      'no-restricted-syntax',
      'no-restricted-syntax',
      'node-test/prefer-todo',
    ],
  ],
  [
    'comment',
    testImport + "await test('later', () => {\n  // nothing yet\n});\n",
    ['no-restricted-syntax', 'no-restricted-syntax', 'node-test/prefer-todo'],
  ],
  [
    'options',
    testImport + "await test('slow', { timeout: 5 }, async () => {\n  // nothing yet\n});\n",
    ['no-restricted-syntax', 'no-restricted-syntax'],
  ],
  [
    'each',
    'declare const it: { each(values: number[]): (title: string, body: () => void) => Promise<void> };\n' +
      "await it.each([1])('later %s', () => {});\n",
    ['@typescript-eslint/no-empty-function', 'no-restricted-syntax'],
  ],
  [
    'subtest',
    testImport +
      "await test('outer', async t => {\n  t.assert.ok(process.env);\n  await t.test('inner', () => {});\n});\n",
    [
      '@typescript-eslint/no-empty-function',
      'no-restricted-syntax',
      'no-restricted-syntax',
      'node-test/prefer-todo',
    ],
  ],
] as const;

const expectedRules = (expected: string | readonly string[] | null): readonly string[] => {
  if (expected === null) return [];
  if (typeof expected === 'string') return [expected];
  return expected;
};

const assertFixtureRules = (
  path: string,
  actual: readonly string[],
  expected: string | readonly string[] | null,
): void => {
  assert.deepEqual(actual, [...expectedRules(expected)].sort(), path);
};

await test('lint rejects duplicate, empty and trivial tests in every test directory', async (t) => {
  const project = await isolatedProject(t);
  const fixtures: { path: string; expectedRule: string | readonly string[] | null }[] = [];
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
    assertFixtureRules(path, [...(rulesByFile.get(path) ?? [])].sort(), expectedRule);
  }
});

// Registration that a runner accepts without running anything, checked against every ESLint config.
const EMPTY = 'Do not leave a test body empty; assert the behaviour or remove the test.';
const NO_BODY = 'Give every test a function body; without one node:test reports a pass.';
const FOCUSED = 'Do not use only or todo on tests; keep the test running or remove it.';
// The configs word the skip and option bans differently, so any message of the rule counts.
const ANY = 'any';

const head = 'import assert from "node:assert/strict";\nimport { test } from "node:test";\n\n';
const body = '() => {\n  assert.equal(Number(process.env.VALUE), 2);\n}';
const run = `await test("adds", ${body});\n`;
const registrations = [
  ['plain', head + run, null],
  [
    'reference',
    head +
      `const check = (): void => {\n  assert.equal(Number(process.env.VALUE), 2);\n};\nawait test("adds", check);\n`,
    null,
  ],
  ['options', head + `await test("adds", { timeout: 500 }, ${body});\n`, null],
  [
    'regex',
    head +
      'await test("matches", () => {\n  assert.equal(/^a$/u.test(process.env.VALUE ?? ""), true);\n});\n',
    null,
  ],
  ['focused', head + `await test.only("adds", ${body});\n`, FOCUSED],
  ['empty', head + 'await test("adds", () => {});\n', EMPTY],
  ['no-body', head + 'await test("later");\n', NO_BODY],
  ['no-body-options', head + 'await test("later", { timeout: 500 });\n', NO_BODY],
  ...['', ' as const', ' satisfies object'].map(
    (suffix, index) =>
      [
        `no-body-options-variable-${String(index)}`,
        head + `const options = { timeout: 500 }${suffix};\nawait test("later", options);\n`,
        NO_BODY,
      ] as const,
  ),
  [
    'options-variable-and-body',
    head + `const options = { timeout: 500 };\nawait test("adds", options, ${body});\n`,
    null,
  ],
  ['no-body-it', 'import { it } from "node:test";\n\nawait it("later");\n', NO_BODY],
  [
    'no-body-subtest',
    head +
      'await test("outer", async (t) => {\n  assert.ok(t.name);\n  await t.test("inner");\n});\n',
    NO_BODY,
  ],
  [
    'no-body-each',
    'declare const it: { each(values: number[]): (title: string) => Promise<void> };\n' +
      'await it.each([1])("later %s");\n',
    NO_BODY,
  ],
  ['undefined-body', head + 'await test("later", undefined);\n', NO_BODY],
  [
    'suite-only',
    'import { describe } from "node:test";\n\ndescribe.only("adds", () => {});\n',
    FOCUSED,
  ],
  ['todo', head + `await test.todo("adds", ${body});\n`, FOCUSED],
  ['skip', head + `await test.skip("adds", ${body});\n`, ANY],
  [
    'suite-skip',
    'import { describe } from "node:test";\n\ndescribe.skip("adds", () => {});\n',
    ANY,
  ],
  ['only-option', head + `await test("adds", { only: true }, ${body});\n`, ANY],
  ['skip-option', head + `await test("adds", { skip: true }, ${body});\n`, ANY],
  ['todo-option', head + `await test("adds", { todo: true }, ${body});\n`, ANY],
] as const;

// Each stage config needs its own folder layout for test files.
const stageTestFolder = (config: string) =>
  config.startsWith('stages/stage-4-requirements/') ? 'tests/course' : 'test';

const stageProject = async (t: TestContext, config: string) => {
  // Stage configs import this plugin and, copied here, resolve it from the root node_modules.
  assert.ok(import.meta.resolve('eslint-plugin-project-structure'));
  const project = await isolatedProject(t);
  const source = join(ROOT, dirname(config));
  const stage = join(project, 'stage');
  await mkdir(join(stage, 'standards'), { recursive: true });
  await copyFile(join(ROOT, config), join(stage, 'eslint.config.ts'));
  // The stage-1 kit keeps its rules in the config itself and has no standard copies.
  if (existsSync(join(source, 'standards'))) {
    for (const name of ['eslint.ts', 'test-syntax.ts']) {
      await copyFile(join(source, 'standards', name), join(stage, 'standards', name));
    }
  }
  await writeFile(join(stage, 'package.json'), '{ "type": "module" }\n');
  const tsconfig = JSON.stringify({
    compilerOptions: { strict: true, module: 'nodenext', types: ['node'], noEmit: true },
    include: ['**/*.ts'],
  });
  await writeFile(join(stage, 'tsconfig.json'), tsconfig);
  await writeFile(join(stage, 'tsconfig.node.json'), tsconfig);
  return stage;
};

const checkRegistrations = async (project: string, folder: string) => {
  await mkdir(join(project, folder), { recursive: true });
  const fixtures = [];
  for (const [name, source, expected] of registrations) {
    const path = join(project, folder, `${name}.test.ts`);
    await writeFile(path, source);
    fixtures.push({ name, path, expected });
  }
  const errorsByFile = lintErrors(
    project,
    fixtures.map(({ path }) => path),
  );
  for (const { name, path, expected } of fixtures) {
    const errors = errorsByFile.get(path);
    assert.ok(errors, `${name}: fixture must be included`);
    const messages = errors
      .filter(({ ruleId }) => ruleId === restricted || ruleId === 'test-body/function')
      .map((e) => e.message);
    if (expected === null) {
      // The fixtures live outside the real folder tree, so only the layout rule may object.
      const others = errors.filter(({ ruleId }) => ruleId !== 'project-structure/folder-structure');
      assert.deepEqual(others, [], `${name}: an ordinary test must pass`);
    } else {
      assert.ok(
        expected === ANY ? messages.length > 0 : messages.includes(expected),
        `${name}: missing "${expected}"`,
      );
      const unrelated = [EMPTY, NO_BODY].filter((other) => other !== expected);
      assert.deepEqual(
        messages.filter((message) => unrelated.includes(message)),
        [],
        name,
      );
    }
  }
};

await test('the root config rejects ordinary hollow and silenced tests', async (t) => {
  await checkRegistrations(await isolatedProject(t), 'scripts');
});

await test('every stage config rejects ordinary hollow and silenced tests', async (t) => {
  const listed = spawnSync('git', ['ls-files', '-z', '--', 'stages/**/eslint.config.ts'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(listed.status, 0, listed.stderr);
  const configs = listed.stdout.split('\0').filter(Boolean);
  assert.equal(configs.length, 6, listed.stdout);
  for (const config of configs) {
    await t.test(config, async (stage) => {
      await checkRegistrations(await stageProject(stage, config), stageTestFolder(config));
    });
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
