import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  type Net,
  type Repo,
  type Row,
  annuityPayment,
  checkContent,
  checkOnline,
  checkReference,
  checkUrl,
  contractProblems,
  githubSlug,
  headingSlugs,
  links,
  localRepo,
  plainInput,
  resetValues,
  scenarioRows,
  SPEC,
} from './check.ts';

// The tests run against the committed kit: the passing case is the real content, and every failing case
// breaks one spot in an in-memory copy of it.
const repo = localRepo(join(import.meta.dirname, '..'));
const SLUG = 'apolenkov/ai-pdlc-learning-stage-2';

function changed(edits: Record<string, (text: string) => string>, added: Record<string, string> = {}): Repo {
  return {
    slug: SLUG,
    files: [...repo.files, ...Object.keys(added)],
    read: (path) => added[path] ?? (edits[path] ?? ((text: string) => text))(repo.read(path)),
  };
}

const failing = (r: Repo) => [...checkContent(r)].filter(([, problems]) => problems.length).map(([check]) => check);
const problemsOf = (r: Repo, check: string) => checkContent(r).get(check) ?? [];

const row = (name: string, input: string, expected: string) => `| ${name} | ${input} | ${expected} |`;
const table = (rows: string[]) => ['| Сценарий | Вход | Ожидаемый результат |', '| --- | --- | --- |', ...rows].join('\n');

describe('markdown helpers', () => {
  it('builds GitHub anchors from Cyrillic headings with punctuation', () => {
    assert.equal(githubSlug('Через терминал · точные команды и восстановление'), 'через-терминал--точные-команды-и-восстановление');
    assert.equal(githubSlug('Шаг 2. Проверяем и согласуем: поздний старт'), 'шаг-2-проверяем-и-согласуем-поздний-старт');
  });

  it('numbers repeated headings like GitHub', () => {
    assert.deepEqual([...headingSlugs('## A\n## A\n```\n## not a heading\n```')], ['a', 'a-1']);
  });

  it('reads inline, auto and reference links in prose but not in code', () => {
    const md = 'See [a](a.md) and <https://x.test/p>.\n`[b](b.md)`\n```\n[c](c.md)\n```\n[ref]: d.md';
    assert.deepEqual(links(md), ['a.md', 'https://x.test/p', 'd.md']);
  });

  it('does not take a footnote for a link definition', () => {
    assert.deepEqual(links('Text[^1].\n\n[^1]: Пояснение к тексту.'), []);
  });
});

describe('localRepo', () => {
  it('walks the folder outside Git and lists only tracked files in a clone without origin', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kit-'));
    // A git hook sets GIT_DIR and friends; they would point git at the outer repository.
    const saved = Object.entries(process.env).filter(([key]) => key.startsWith('GIT_'));
    for (const [key] of saved) delete process.env[key];
    try {
      writeFileSync(join(dir, 'a.md'), 'one\r\ntwo');
      mkdirSync(join(dir, 'drafts'));
      writeFileSync(join(dir, 'drafts', 'note.md'), 'draft');
      assert.deepEqual(localRepo(`${dir}/`).files.sort(), ['a.md', 'drafts/note.md']);
      execFileSync('git', ['init', '-q'], { cwd: dir });
      execFileSync('git', ['add', 'a.md'], { cwd: dir });
      const repo = localRepo(dir);
      assert.deepEqual(repo.files, ['a.md']);
      assert.equal(repo.read('a.md'), 'one\ntwo');
    } finally {
      Object.assign(process.env, Object.fromEntries(saved));
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('contract arithmetic', () => {
  it('matches the payments of the baseline', () => {
    assert.equal(annuityPayment(3_000_000, 16, 240), 41_738);
    assert.equal(annuityPayment(120_000, 0, 12), 10_000);
  });

  it('reads only plain three-value inputs', () => {
    assert.deepEqual(plainInput('120 000 ₽; 0%; 1,5 месяца'), [120_000, 0, 1.5]);
    assert.equal(plainInput('Сначала 120 000 ₽; 0%; 12 месяцев, затем 1,5 месяца'), undefined);
    assert.deepEqual(plainInput('-1 000 ₽; −5%; 12 месяцев'), [-1000, -5, 12]);
  });

  it('expects a payment for a valid input and an error for an invalid one', () => {
    const rows: Row[] = [
      { name: 'a', input: '120 000 ₽; 0%; 12 месяцев', expected: 'Ежемесячный платеж 10 000 ₽' },
      { name: 'b', input: '120 000 ₽; 0%; 12 месяцев', expected: 'Ошибка суммы' },
      { name: 'c', input: '0 ₽; 16%; 240 месяцев', expected: 'Ежемесячный платёж 0 ₽' },
      { name: 'd', input: '120 000 ₽; 0%; 1,5 месяца', expected: 'Ошибка срока' },
      { name: 'e', input: '120 000 ₽; −1%; 12 месяцев', expected: 'Ежемесячный платёж 10 000 ₽' },
      { name: 'f', input: '-5 ₽; 16%; 240 месяцев', expected: 'Ошибка суммы' },
    ];
    // «платеж» without ё is still a payment, so «a» passes. «b», «c» and «e» break the rules; «d» and «f» are correct.
    assert.deepEqual(contractProblems(rows), [
      '«b»: the input is valid, but no payment is expected',
      '«c»: the input is invalid, but no error is expected',
      '«e»: the input is invalid, but no error is expected',
    ]);
  });

  it('takes the reset values from the first baseline scenario', () => {
    assert.deepEqual(resetValues(scenarioRows(repo.read(SPEC))), ['3 000 000 ₽', '16%', '240 месяц']);
  });
});

describe('checkContent', () => {
  it('passes on the committed kit', () => {
    assert.deepEqual(failing(repo), []);
  });

  it('rejects a baseline with the step 1 solution in it', () => {
    const solved = changed({ [SPEC]: (s) => s.replace(/(\| Недопустимый срок .*\n)/, '$1| Успешный расчёт, затем ошибка | x | y |\n') });
    assert.deepEqual(failing(solved), ['baseline-scenarios']);
  });

  it('rejects a payment that does not follow the formula or cannot be read', () => {
    assert.deepEqual(failing(changed({ [SPEC]: (s) => s.replace('41 738 ₽', '41 739 ₽') })), ['payments']);
    assert.deepEqual(failing(changed({ [SPEC]: (s) => s.replace('41 738 ₽', '41 739 ₽.') })), ['payments']);
  });

  it('rejects the step 1 and step 2 rules, an answered question and a filled SHA on main', () => {
    const cases: Record<string, (s: string) => string>[] = [
      { [SPEC]: (s) => s.replace('## Проектные замечания', 'Действие «Сбросить» возвращает исходные значения.\n\n## Проектные замечания') },
      { [SPEC]: (s) => s.replace('## Проектные замечания', 'При ошибочном вводе предыдущий результат очищается.\n\n## Проектные замечания') },
      { [SPEC]: (s) => s.replace(/Что делать с предыдущим успешным результатом[^\n]*/, 'Для данного упражнения открытых вопросов нет.') },
      { 'transfer.md': (s) => s.replace('<40 символов из git rev-parse origin/main>', 'a'.repeat(40)) },
    ];
    for (const edit of cases) assert.deepEqual(failing(changed(edit)), ['baseline-state']);
  });

  it('rejects learner work committed to the kit', () => {
    assert.deepEqual(failing(changed({}, { 'intents/clear-calculation-result.md': '# Замысел' })), ['baseline-state']);
  });

  it('rejects a document that names other reset values', () => {
    assert.deepEqual(failing(changed({ 'ai/request.md': (s) => s.replace(/240\s+месяцев/, '120 месяцев') })), ['reset-values']);
  });

  it('rejects a document that weakens the repeated reset', () => {
    assert.deepEqual(failing(changed({ 'AGENTS.md': (s) => s.replace('не показывает ошибку', 'показывает ошибку') })), ['repeat-reset']);
  });

  it('rejects a document where every copy of a counted phrase has another number', () => {
    assert.deepEqual(failing(changed({ 'review/request.md': (s) => s.replaceAll('восемь сценариев', 'семь сценариев') })), ['scenario-counts']);
    const edits: [string, string, string][] = [
      ['review/request.md', 'три новых сценария', 'два новых сценария'],
      ['.github/pull_request_template.md', 'пять сценариев шага 1', 'четыре сценария шага 1'],
      ['AGENTS.md', 'три сценария сброса', '**4** сценария сброса'],
    ];
    for (const [file, from, to] of edits) {
      const problems = problemsOf(changed({ [file]: (s) => { assert.ok(s.includes(from), `${file} has «${from}»`); return s.replace(new RegExp(from, 'gi'), to); } }), 'scenario-counts');
      assert.ok(problems.length > 0, `${file}: ${to}`);
    }
  });

  it('rejects an old step label in a learner document', () => {
    assert.deepEqual(failing(changed({ 'README.md': (s) => `${s}\nПродолжайте на R2.\n` })), ['old-step-labels']);
    assert.deepEqual(failing(changed({ 'README.md': (s) => `${s}\nВерсия R10 и CR1 не метки шагов.\n` })), []);
  });

  it('rejects a lost rule on human approval', () => {
    assert.deepEqual(failing(changed({ 'AGENTS.md': (s) => s.replace('ИИ и автоматическая проверка одобрение не заменяют', '') })), ['human-approval']);
  });

  it('rejects a broken file link, a broken anchor and a malformed escape', () => {
    const broken = changed({
      'README.md': (s) => s.replace('(transfer.md)', '(transfers.md)').replace('(SECURITY.md)', '(a%zz.md)'),
      'review/request.md': (s) => s.replace('#дальше-по-курсу', '#дальше'),
    });
    const problems = problemsOf(broken, 'local-links');
    assert.equal(problems.length, 3);
    assert.ok(problems.some((p) => /transfers\.md does not exist/.test(p)));
    assert.ok(problems.some((p) => /malformed/.test(p)));
    assert.ok(problems.some((p) => /no heading #дальше/.test(p)));
  });
});

describe('checkReference', () => {
  const baseline = scenarioRows(repo.read(SPEC));
  const reset = resetValues(baseline);
  const base = baseline.map((r) => row(r.name, r.input, r.expected));
  const step1Row = row('Успешный расчёт, затем ошибка', 'Сначала 120 000 ₽; 0%; 12 месяцев, затем 1,5 месяца', 'Сначала платёж 10 000 ₽; затем ошибка у поля срока и «—»');
  const state = 'Сумма 3 000 000 ₽, ставка 16%, срок 240 месяцев; ошибок нет, результат «—»; новый расчёт не выполняется';
  const resets = [
    row('Сброс после успешного расчёта', 'Рассчитать 120 000 ₽; 0%; 12 месяцев, затем нажать «Сбросить»', state),
    row('Сброс после ошибки', 'Получить ошибку срока, затем нажать «Сбросить»', state.replace('ошибок нет', 'ошибка очищена')),
    row('Повторный сброс', 'Нажать «Сбросить» дважды подряд', state),
  ];
  const closed = '\n\nДля данного упражнения открытых вопросов нет.';
  const rule = '### ПРАВИЛА\n\nДействие «Сбросить» возвращает сумму к 3 000 000 ₽, ставку к 16%, срок к 240 месяцам. Сброс не запускает расчёт автоматически.\n\n### СЦЕНАРИИ\n\n';
  const step1 = table([...base, step1Row]) + closed;
  const step2 = (rows = resets, text = rule) => text + table([...base, step1Row, ...rows]) + closed;
  const problems = (s1: string, s2: string) => checkReference(baseline, reset, s1, s2);

  it('accepts references that add one step 1 and three reset scenarios to the baseline', () => {
    assert.deepEqual(problems(step1, step2()), []);
  });

  it('finds the reset rule after another sentence that names the button', () => {
    assert.deepEqual(problems(step1, step2(resets, rule.replace('Действие', 'Форма содержит кнопку «Сбросить». Действие'))), []);
  });

  it('reads the reset rule from the prose, not from a scenario row', () => {
    assert.match(problems(step1, step2(resets, 'Сброс не запускает расчёт автоматически.\n\n')).join('\n'), /does not name all initial values/);
  });

  it('rejects each broken part of a reference', () => {
    const cases: [string, string, RegExp][] = [
      [step1.replace('41 738 ₽', '41 700 ₽'), step2(), /baseline scenarios differ/],
      [step1, step2().replace('ошибка у поля срока', 'старый платёж'), /step 1 scenarios changed/],
      [step1, step2(resets.slice(0, 2)), /reset scenarios/],
      [step1, step2([resets[0], resets[1].replace('Получить ошибку срока', 'Ввести значения'), resets[2]]), /lacks its precondition/],
      [step1, step2([resets[0], resets[1].replace('ошибка очищена', 'ошибка срока'), resets[2]]), /leaves an error on screen/],
      [step1, step2([resets[0], resets[1], resets[2].replace('«—»', '10 000 ₽')]), /does not clear the result/],
      [step1, step2([resets[0], resets[1], resets[2].replace('; новый расчёт не выполняется', '')]), /does not rule out a calculation/],
      [step1, step2(resets, rule.replace('240 месяцам', '120 месяцам')), /reset rule does not name/],
      [step1, step2(resets, rule.replace('Сброс не запускает расчёт автоматически.', '')), /does not calculate is missing/],
      [step1.replace('Для данного упражнения открытых вопросов нет.', ''), step2(), /step 1 reference: the open question/],
    ];
    for (const [s1, s2, expected] of cases) assert.ok(problems(s1, s2).some((p) => expected.test(p)), `${expected} not reported`);
  });

  it('rejects a reference whose added step 1 scenario keeps the old result', () => {
    const s1 = step1.replace('ошибка у поля срока и «—»', 'ошибка у поля срока');
    assert.ok(problems(s1, step2().replace('ошибка у поля срока и «—»', 'ошибка у поля срока')).some((p) => /must end with an error/.test(p)));
  });
});

describe('online checks with a fake network', () => {
  const pages: Record<string, string> = {
    'https://course.test/a.html': '<meta http-equiv="refresh" content="0;url=ru/a.html">',
    'https://course.test/ru/a.html': '<h2 id="jira">Jira</h2>',
  };
  const branches = new Map([['course/example/one', '1'.repeat(40)], ['course/example/two', '2'.repeat(40)]]);
  const requested: string[] = [];
  const net: Net = {
    async get(url) {
      requested.push(url);
      if (url.startsWith('https://raw.githubusercontent.com/o/r/')) return { status: url.includes('/main/') ? 200 : 404, body: '' };
      return url in pages ? { status: 200, body: pages[url] } : { status: 404, body: '' };
    },
    async heads(repoUrl, wanted) {
      if (repoUrl !== 'https://github.com/o/r.git') throw new Error('repository not found');
      return new Map([...branches].filter(([b]) => wanted.length === 0 || wanted.includes(b)));
    },
  };
  const site: Repo = { slug: 'o/r', files: ['.github/workflows/check.yml'], read: () => '' };

  it('follows the language redirect and finds the fragment', async () => {
    assert.equal(await checkUrl('https://course.test/a.html#jira', site, net), undefined);
    assert.match((await checkUrl('https://course.test/a.html#kilo', site, net)) ?? '', /no element #kilo/);
    assert.match((await checkUrl('https://course.test/missing.html', site, net)) ?? '', /HTTP 404/);
  });

  it('checks GitHub links by branch, raw file, workflow file and repository', async () => {
    assert.equal(await checkUrl('https://github.com/o/r/compare/course/example/one...course/example/two', site, net), undefined);
    assert.match((await checkUrl('https://github.com/o/r/compare/course/example/one...nope', site, net)) ?? '', /branches nope do not exist/);
    assert.equal(await checkUrl('https://github.com/o/r/blob/main/docs/x.md', site, net), undefined);
    assert.match((await checkUrl('https://github.com/o/r/blob/dev/docs/x.md', site, net)) ?? '', /HTTP 404/);
    assert.equal(await checkUrl('https://github.com/o/r/actions/workflows/check.yml/badge.svg?branch=main', site, net), undefined);
    assert.match((await checkUrl('https://github.com/o/r/actions/workflows/chek.yml', site, net)) ?? '', /no \.github\/workflows\/chek\.yml/);
    await assert.rejects(checkUrl('https://github.com/o/missing/security/advisories/new', site, net));
  });

  it('reads the reference specifications at the listed commits and reports them', async () => {
    const legacy = changed({
      'README.md': () => '[step 2](https://github.com/o/r/compare/course/example/one...course/example/two)',
      'docs/practice.md': () => '',
      'ai/request.md': () => '',
      'review/request.md': () => '',
    });
    const missing = await checkOnline(legacy, net);
    assert.match(missing.report.get('step1-reference')?.[0] ?? '', /practice[.]md.*missing/);
    const kit = changed({ 'docs/practice.md': () => legacy.read('README.md') });
    requested.length = 0;
    const { report, notes } = await checkOnline(kit, net);
    assert.ok(requested.includes(`https://raw.githubusercontent.com/o/r/${'1'.repeat(40)}/specification.md`));
    assert.match(notes[0], /course\/example\/one@1{40}, course\/example\/two@2{40}/);
    assert.match((report.get('step1-reference') ?? [])[0], /HTTP 404 \/ 404/);
  });

  it('says when it cannot tell which repository it checks', async () => {
    const kit = { ...changed({ 'docs/practice.md': () => '', 'README.md': () => '', 'ai/request.md': () => '', 'review/request.md': () => '' }), slug: '' };
    const { report } = await checkOnline(kit, net);
    assert.ok((report.get('external-links') ?? []).some((p) => /repository is unknown/.test(p)));
  });
});
