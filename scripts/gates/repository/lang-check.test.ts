import '../../lib/git-test-env.ts';

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import names from '../../../docs/pages/sdlc-development/course-names.json' with { type: 'json' };

await test('review checklist uses the exact lesson titles in review order', () => {
  const checklist = readFileSync(
    join(import.meta.dirname, '../../../docs/review/CHECKLIST.md'),
    'utf8',
  );
  const ids = [
    '0',
    '0a',
    'sdd',
    'metarepo',
    '1',
    '2',
    '3',
    '4-team',
    '3-star',
    '4-new',
    '4-legacy',
    'delivery',
    'i1',
    'i2',
    'i3',
    'i4',
  ] as const;
  const titles = Array.from(checklist.matchAll(/· ([^*]+)\*\*/gu), (match) => match[1]);
  assert.deepEqual(
    titles,
    ids.map((id) => names.guides[id].title),
  );
});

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

await test('video instructions, new specs and root settings require English', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'course-scope-'));
  const checked = [
    'video/new/film/briefs/WORKER.md',
    'video/new/film/critique/scene-01.md',
    'openspec/config.yaml',
    'openspec/specs/new/spec.md',
    'openspec/changes/new/tasks.md',
    'lefthook.yml',
    '.editorconfig',
    'settings.json',
    'scripts/guide.md',
    '.ls-lint.yml',
  ];
  const frozen = [
    'scripts/guides/legacy-tz-2021.md',
    'video/new/storyboard.md',
    'video/new/film/briefs/scene-01.md',
    'video/new/film/work/vo-input.md',
    'video/route-copy.md',
    'video/block-0/film/compositions/scene-01.html',
    'openspec/specs/course-home/spec.md',
    'openspec/specs/course-film-language-pilot/spec.md',
    'openspec/changes/upgrade-course-openspec-230/tasks.md',
    'openspec/changes/archive/2026-12-27-upgrade-course-openspec-230/tasks.md',
  ];
  try {
    execFileSync('git', ['init', '-q'], { cwd });
    for (const file of [...checked, ...frozen]) {
      mkdirSync(dirname(join(cwd, file)), { recursive: true });
      writeFileSync(join(cwd, file), 'Текст');
    }
    execFileSync('git', ['add', '.'], { cwd });
    rmSync(join(cwd, 'lefthook.yml'));
    const run = (...args: string[]) =>
      spawnSync(process.execPath, [checker, ...args], { cwd, encoding: 'utf8' });
    const disk = run();
    const index = run('--staged');
    assert.equal(disk.status, 1);
    assert.match(disk.stderr, /lefthook\.yml: missing/u);
    assert.doesNotMatch(disk.stderr, /ENOENT/u);
    assert.ok(disk.stderr.includes('video/new/film/briefs/WORKER.md:1:'));
    assert.equal(index.status, 1);
    for (const file of checked) assert.ok(index.stderr.includes(file + ':1:'), file);
    for (const file of frozen) assert.ok(!index.stderr.includes(file), file);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
