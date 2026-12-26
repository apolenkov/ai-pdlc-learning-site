import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

const checker = join(import.meta.dirname, 'lang-check.ts');

await test('the language check reports contributor prose and reads the index in the hook', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'course-language-'));
  const write = (file: string, text: string) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), text);
  };
  const git = (...args: string[]) => execFileSync('git', args, { cwd });
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [checker, ...args], { cwd, encoding: 'utf8' });
  try {
    git('init', '-q');
    write('CONTRIBUTING.md', '# Guide\nПривет');
    write('docs/pages/lesson.md', 'Урок');
    write('README.md', 'Course');
    write('docs/pages/style.css', ".label { content: 'Урок' }");
    write('scripts/translation.ts', 'const words: Record<string, number> = { один: 1 };');
    write('README.ru.md', 'Перевод');
    write('scripts/example.ts', "export const title = 'Урок';");
    git('add', '.');
    const result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /CONTRIBUTING\.md:2/u);
    write('CONTRIBUTING.md', '# Guide');
    assert.equal(run().status, 0);
    assert.match(run('--staged').stderr, /CONTRIBUTING\.md:2/u);
    git('add', '.');
    git(
      '-c',
      'user.name=Example',
      '-c',
      'user.email=example@example.org',
      'commit',
      '-qm',
      'fixture',
    );
    write('skills/setup/SKILL.md', 'Помощь');
    write('.github/workflows/ci.yml', '# Проверка');
    write('docs/review/CHECKLIST.md', 'Список');
    write('video/kit.css', '/* "Текст" */');
    write('scripts/key.ts', 'const item = { имя: 1 };');
    write('video/build.sh', '# Сценарий');
    write('scripts/inline.ts', 'run(); // Проверка');
    git('add', '.');
    const files = run();
    for (const file of [
      'skills/setup/SKILL.md',
      '.github/workflows/ci.yml',
      'docs/review/CHECKLIST.md',
      'video/kit.css',
      'scripts/key.ts',
      'video/build.sh',
      'scripts/inline.ts',
    ]) {
      assert.ok(files.stderr.includes(file + ':1:'), file);
    }
    write('README.md', 'Привет');
    write('scripts/example.ts', '/* English\nשלום */\nconst имя = 1;');
    git('add', 'scripts');
    const staged = run('--staged');
    assert.equal(staged.status, 1);
    assert.match(staged.stderr, /example\.ts:2/u);
    assert.match(staged.stderr, /example\.ts:3/u);
    assert.doesNotMatch(staged.stderr, /README/u);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
