import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import test from 'node:test';

import { decodeHtmlEntities } from '../../../docs/pages/sdlc-development/i18n/core.ts';
import { guideContent } from '../guide-content.ts';

const createFixture = async (sandbox: string, env: NodeJS.ProcessEnv, csvIntent: string) => {
  const origin = resolve(sandbox, 'origin.git');
  const seed = resolve(sandbox, 'seed');
  const clone = resolve(sandbox, 'clone');
  const git = (cwd: string, ...args: string[]): string =>
    execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git(sandbox, 'init', '--bare', '--initial-branch=main', origin);
  await mkdir(seed);
  git(seed, 'init', '--initial-branch=main');
  git(seed, 'config', 'user.name', 'Course Fixture');
  git(seed, 'config', 'user.email', 'course@example.invalid');
  await writeFile(resolve(seed, 'intent.md'), csvIntent);
  git(seed, 'add', 'intent.md');
  git(seed, 'commit', '-m', 'CSV intent fixture');
  git(seed, 'remote', 'add', 'origin', origin);
  git(seed, 'push', '-u', 'origin', 'main');
  git(sandbox, 'clone', origin, clone);
  git(clone, 'config', 'user.name', 'Course Analyst');
  git(clone, 'config', 'user.email', 'analyst@example.invalid');
  return { clone, git };
};

const isolatedEnv = (): NodeJS.ProcessEnv => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_TERMINAL_PROMPT: '0',
  };
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE'])
    Reflect.deleteProperty(env, name);
  return env;
};

// Copy the real linter into a separate course clone inside the fixture sandbox.
const copyLinter = async (sandbox: string): Promise<string> => {
  const standard = resolve(sandbox, 'course-linter/standards/sdlc-analysis-standard');
  await mkdir(resolve(standard, 'tools'), { recursive: true });
  for (const file of ['package.json', 'tools/intent-lint.ts']) {
    await copyFile(
      new URL(`../../../standards/sdlc-analysis-standard/${file}`, import.meta.url),
      resolve(standard, file),
    );
  }
  return standard;
};

// Commands live in the collapsed extras list: the step actions come first, then that list in order.
const stepUnits = (step: { actions: string[]; advanced?: string | null }): string[] =>
  [
    ...step.actions,
    ...[...(step.advanced ?? '').matchAll(/<li>([^]*?)<\/li>/gu)].map((m) => m[1]!),
  ].map((text) => text.replaceAll('\u00a0', ' '));

const LINT_PATH = '<абсолютный путь к вашему intent.md>';
const CLONE_PATH = '<абсолютный путь к рабочей копии аналитика>';

/** Program and arguments of a lesson command. It holds only words and text in double quotes, so no shell is needed. */
const argvOf = (html: string): string[] => {
  const command = decodeHtmlEntities(html);
  const words = [...command.matchAll(/"([^"$`\\]*)"|[^\s"'`$&|;<>()*?~\\]+/gu)];
  assert.equal(words.map(([word]) => word).join(' '), command, 'a command without shell syntax');
  return words.map(([word, quoted]) => quoted ?? word);
};

/** Runs a lesson command as a program with a list of arguments: no shell reads the paths. */
const runCommand = (
  [program = '', ...args]: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
): string =>
  execFileSync(program, args, { ...options, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const lintCommandOf = (): string =>
  /<pre><code>(npm run intent:lint [^]*?)<\/code><\/pre>/u.exec(
    guideContent.stages.i4.steps[0]!.actions[0]!,
  )![1]!;

await test('published intent commands preserve the CSV intent and the final approved revision', async () => {
  // Outside the repository: only this fixture receives the course commands and local pushes.
  const sandbox = await realpath(await mkdtemp(resolve(tmpdir(), 'intent-course-')));
  const env = isolatedEnv();
  const path = 'intents/clear-result/intent.md';
  const csvIntent = '# Выгрузка CSV\nСостояние: черновик\n';
  try {
    const { clone, git } = await createFixture(sandbox, env, csvIntent);
    const intent = await readFile(
      new URL(
        '../../../docs/pages/sdlc-development/guides/examples/intent-plan/strong-intent.md',
        import.meta.url,
      ),
      'utf8',
    );
    const standard = await copyLinter(sandbox);
    let cwd = clone;
    let lintRuns = 0;
    const lintCommand = argvOf(lintCommandOf());
    assert.ok(lintCommand.includes(LINT_PATH), 'the lint command names the file to check');
    const runLint = (): void => {
      cwd = standard;
      const command = lintCommand.map((word) => (word === LINT_PATH ? resolve(clone, path) : word));
      assert.match(runCommand(command, { cwd, env }), /intent lint passed \(режим stage1\)/u);
      lintRuns++;
    };
    let finalSha = '';
    let diffBeforeMerge = '';
    for (const step of guideContent.stages.i4.steps.slice(2, 4)) {
      for (const action of stepUnits(step)) {
        if (action.includes('в Explorer создайте отдельную папку')) {
          await mkdir(resolve(clone, 'intents/clear-result'), { recursive: true });
          await writeFile(resolve(clone, path), intent);
        }
        if (action.includes('аналитик меняет только поле состояния')) {
          await writeFile(
            resolve(clone, path),
            intent.replace('Состояние: черновик', 'Состояние: принят'),
          );
        }
        if (action.includes('Повторите проверку линтером')) runLint();
        if (action.includes('выполняет Merge')) {
          // GitLab performs the merge: the fixture fast-forwards origin/main to the approved branch.
          diffBeforeMerge = git(clone, 'diff', 'main', '--name-only').trim();
          git(clone, 'push', 'origin', 'HEAD:main');
        }
        const command = /<pre><code>((?:git |cd )[^]*?)<\/code><\/pre>/u.exec(action)?.[1];
        if (!command) continue;
        if (command.startsWith('cd ')) {
          assert.deepEqual(argvOf(command), ['cd', CLONE_PATH]);
          cwd = clone;
          continue;
        }
        const output = runCommand(argvOf(command), { cwd, env });
        if (command === 'git status --short') assert.equal(output, '');
        if (command === 'git status --short --untracked-files=all')
          assert.equal(output.trim(), `?? ${path}`);
        if (command.startsWith('git diff --cached')) {
          assert.match(output, /\+Состояние: (?:черновик|принят)/u);
          assert.equal(git(clone, 'diff', '--cached', '--name-only').trim(), path);
        }
        if (command === 'git rev-parse HEAD') finalSha = output.trim();
      }
    }
    assert.equal(lintRuns, 1, 'the final linter really ran from the separate course clone');
    assert.equal(cwd, clone, 'Git commands run only after explicit cwd restoration');
    assert.match(finalSha, /^[a-f0-9]{40}$/u);
    assert.equal(git(clone, 'rev-parse', 'origin/intent/clear-result').trim(), finalSha);
    assert.match(git(clone, 'show', `${finalSha}:${path}`), /Состояние: принят/u);
    assert.equal(await readFile(resolve(clone, 'intent.md'), 'utf8'), csvIntent);
    assert.equal(diffBeforeMerge, path, 'before Merge the branch differs from main by one file');
    assert.equal(
      git(clone, 'rev-parse', 'main').trim(),
      finalSha,
      'after Pull main is the approved revision',
    );
    assert.equal(git(clone, 'status', '--short'), '');
  } finally {
    assert.ok(sandbox.startsWith(`${await realpath(tmpdir())}/intent-course-`));
    await rm(sandbox, { recursive: true, force: true });
  }
});
