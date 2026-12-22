import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';

import {
  loadEnglishDictionary,
  normalizeTranslationText,
  translateHtml,
  translateTree,
} from './html.ts';

const dictionary = {
  'Current title': 'English title',
  'Read the next step': 'Continue to the next step',
  'A useful hint': 'An actionable hint',
  'An accessible name': 'English accessible name',
  'Problem heading': 'Problem',
  'A chapter title': 'English chapter title',
  'npm test': 'run a test',
};

await test('translation keys normalize source whitespace and HTML entities', () => {
  assert.equal(normalizeTranslationText('  A&nbsp;useful\n  hint  '), 'A useful hint');
  assert.equal(normalizeTranslationText('The &quot;current&quot; title'), 'The "current" title');
  assert.equal(normalizeTranslationText('cafe\u0301'), 'café');
});

await test('HTML translations change prose and presentation attributes only', () => {
  const source =
    '<h1 title="Current title">Current title</h1>' +
    '<button aria-label="An accessible name" data-label="Problem heading" data-route="/ru/lesson">Read the next step</button>' +
    '<a href="/ru/lesson#step-1" id="step-1">Read the next step</a>' +
    '<img alt="A useful hint" width="32" height="18">';
  const translated = translateHtml(source, 'en', dictionary);

  assert.equal(
    translated,
    '<h1 title="English title">English title</h1>' +
      '<button aria-label="English accessible name" data-label="Problem" data-route="/ru/lesson">Continue to the next step</button>' +
      '<a href="/ru/lesson#step-1" id="step-1">Continue to the next step</a>' +
      '<img alt="An actionable hint" width="32" height="18">',
  );
});

await test('code, terminal commands, scripts, styles and textareas remain byte-identical', () => {
  const source =
    '<p>Read the next step</p><pre><code>git status --short\n$ npm test</code></pre>' +
    '<script>const message = "Read the next step";</script>' +
    '<style>.chapter { width: 32px; }</style><textarea>A useful hint</textarea>';
  const translated = translateHtml(source, 'en', dictionary);

  assert.equal(
    translated,
    '<p>Continue to the next step</p><pre><code>git status --short\n$ npm test</code></pre>' +
      '<script>const message = "Read the next step";</script>' +
      '<style>.chapter { width: 32px; }</style><textarea>A useful hint</textarea>',
  );
});

await test('learner-visible templates and SVG labels are translated without changing geometry', () => {
  const source =
    '<template id="guide-supplement"><p>Read the next step</p></template>' +
    '<svg viewBox="0 0 32 18" width="32"><title>A chapter title</title>' +
    '<text x="4" y="12">Read the next step</text></svg>';
  const translated = translateHtml(source, 'en', dictionary);

  assert.equal(
    translated,
    '<template id="guide-supplement"><p>Continue to the next step</p></template>' +
      '<svg viewBox="0 0 32 18" width="32"><title>English chapter title</title>' +
      '<text x="4" y="12">Continue to the next step</text></svg>',
  );
});

await test('Russian stays byte-identical and dynamic data keeps its structure', () => {
  const source = '<button aria-label="An accessible name">Read the next step</button>';
  assert.equal(translateHtml(source, 'ru', dictionary), source);
  assert.equal(
    translateHtml('<p>Current title</p>', 'he', { 'Current title': 'Localized title' }),
    '<p>Localized title</p>',
  );
  assert.deepEqual(
    translateTree(
      {
        stageId: '0',
        steps: [{ title: 'Current title', label: 'Current title', command: 'npm test' }],
      },
      dictionary,
    ),
    {
      stageId: '0',
      steps: [{ title: 'English title', label: 'English title', command: 'npm test' }],
    },
  );
});

await test('every page dictionary loads independently and pilot selections merge cleanly', () => {
  const catalogFiles = readdirSync(new URL('../../data/i18n/en/', import.meta.url)).filter((name) =>
    name.endsWith('.json'),
  );
  assert.ok(catalogFiles.length > 0);

  for (const filename of catalogFiles) {
    const dictionary = loadEnglishDictionary([filename]);
    assert.ok(Object.keys(dictionary).length > 0, filename);
    for (const [source, target] of Object.entries(dictionary)) {
      assert.ok(source.length > 0, `${filename}: source text must be non-empty`);
      assert.ok(target.trim().length > 0, `${filename}: translation is empty for ${source}`);
    }
  }

  for (const selected of [
    ['shared-ui', 'index-01'],
    ['shared-ui', 'guides-index-01', 'guides-index-02', 'guides-index-03', 'guides-index-04'],
    [
      'shared-ui',
      'guides-p1-zachem-05',
      'guides-p1-zachem-01',
      'guides-p1-zachem-02',
      'guides-p1-zachem-03',
      'guides-p1-zachem-04',
    ],
    ['shared-ui', 'guides-examples-intent-plan-strong-intent-01'],
  ])
    assert.ok(Object.keys(loadEnglishDictionary(selected)).length > 0, selected.join(', '));

  assert.equal(
    loadEnglishDictionary(['shared-ui', 'guides-examples-intent-plan-strong-intent-01'])[
      'План изменений'
    ],
    'Change Plan',
    'a page dictionary overrides shared-ui wording when both define the same key',
  );
});

await test('course terminology preserves the team name and distinguishes GitHub PR from GitLab MR', () => {
  const teamSource = 'Команда развития процессов AI PDLC';
  const teamEnglish = 'AI PDLC Process Development Team';
  const mergeRequestSource = 'Запрос на слияние (Merge Request, MR)';
  const mergeRequestEnglish = 'Merge request (MR)';
  const mergeRequestDescriptionSource =
    'Предложение влить правки из одной ветки в другую (в GitHub — Pull Request). В запросе люди проверяют разницу, оставляют замечания и комментарии; запрос с требованиями одобряет владелец продукта; запрос с кодом принимает техлид после ревью.';

  type Terminology = {
    roles: ReturnType<typeof loadEnglishDictionary>;
    glossary: ReturnType<typeof loadEnglishDictionary>;
  };
  const assertCourseTerminology = ({ roles, glossary }: Terminology): void => {
    assert.equal(
      roles[teamSource],
      teamEnglish,
      'the process team name has its approved English form',
    );
    assert.equal(
      glossary[mergeRequestSource],
      mergeRequestEnglish,
      'the GitLab term remains Merge Request (MR)',
    );
    assert.match(
      glossary[mergeRequestDescriptionSource] ?? '',
      /\bpull request\b[^.]*\bin GitHub\b/iu,
      'the glossary identifies GitHub’s term as Pull Request',
    );
  };

  const real: Terminology = {
    roles: loadEnglishDictionary(['roles-01']),
    glossary: loadEnglishDictionary(['glossary-02']),
  };
  assertCourseTerminology(real);
  assert.equal(
    translateHtml(`<p>${teamSource}</p>`, 'en', real.roles),
    `<p>${teamEnglish}</p>`,
    'the real course renderer applies the approved team-name pair',
  );
  assert.equal(
    translateHtml(`<dt>${mergeRequestSource}</dt>`, 'en', real.glossary),
    `<dt>${mergeRequestEnglish}</dt>`,
    'the real course renderer applies the Merge Request pair',
  );
  assert.match(
    translateHtml(`<p>${mergeRequestDescriptionSource}</p>`, 'en', real.glossary),
    /\bpull request\b[^.]*\bin GitHub\b/iu,
    'the rendered glossary keeps the GitHub Pull Request distinction',
  );

  const wrongTeam = { ...real, roles: { ...real.roles, [teamSource]: 'AI PDLC Team' } };
  const conflatedLabel = {
    ...real,
    glossary: { ...real.glossary, [mergeRequestSource]: 'Pull Request (PR)' },
  };
  const conflatedDescription = {
    ...real,
    glossary: {
      ...real.glossary,
      [mergeRequestDescriptionSource]: real.glossary[mergeRequestDescriptionSource]!.replace(
        /pull request/iu,
        'merge request',
      ),
    },
  };
  assert.throws(
    () => assertCourseTerminology(wrongTeam),
    /approved English form/u,
    'the negative control rejects a different process-team name',
  );
  assert.throws(
    () => assertCourseTerminology(conflatedLabel),
    /GitLab term remains Merge Request/u,
    'the negative control rejects substituting Pull Request (PR) for the GitLab term',
  );
  assert.throws(
    () => assertCourseTerminology(conflatedDescription),
    /glossary identifies GitHub’s term as Pull Request/u,
    'the negative control rejects conflating the GitHub term with Merge Request',
  );
});

await test('Hebrew numbers and conjunction are localized in prose, SVG and marked pre blocks', () => {
  const dictionary = {
    'Показать 10 000 строк': 'להציג 10 000 שורות',
    'Проверить 10 000 строк': 'לבדוק 10 000 שורות',
  };
  const source =
    '<p>Показать 10 000 строк</p>' +
    '<svg viewBox="0 0 10 10"><text>Показать 10 000 строк</text></svg>' +
    '<pre data-i18n-pre="prompt"><code>Проверить 10 000 строк</code></pre>' +
    '<pre><code>echo 10 000 &amp;&amp; git log</code></pre>' +
    '<p>10 000 שורות ו-24 חודשים</p>';
  const translated = translateHtml(source, 'he', dictionary);
  assert.equal(
    translated,
    '<p>להציג 10\u00a0000 שורות</p>' +
      '<svg viewBox="0 0 10 10"><text>להציג 10\u00a0000 שורות</text></svg>' +
      '<pre data-i18n-pre="prompt"><code>לבדוק 10\u00a0000 שורות</code></pre>' +
      '<pre><code>echo 10 000 &amp;&amp; git log</code></pre>' +
      '<p>10\u00a0000 שורות ו\u05be24 חודשים</p>',
  );
  assert.equal(
    translateHtml('<p>10 000 &amp; ו-24</p>', 'he', { unused: 'unused' }),
    '<p>10\u00a0000 &amp; ו\u05be24</p>',
    'untranslated Hebrew text keeps existing entities instead of escaping them twice',
  );
});

await test('Hebrew SVG labels get an RTL base only when Hebrew is mixed with a Latin start', () => {
  const dictionary = {
    'Step title': 'OpenSpec 10 000 שלבים',
    'Hebrew title': 'בדיקה 10 000',
    'Latin title': 'OpenSpec',
    'A & B': 'A & B 10 000 שלבים',
  };
  const source =
    '<svg><text>Step title</text><text>Hebrew title</text><text>Latin title</text>' +
    '<text>10 000 שורות</text></svg>' +
    '<p>Step title</p>' +
    '<p title="Step title">A &amp; B</p>';
  assert.equal(
    translateHtml(source, 'he', dictionary),
    '<svg><text>\u200fOpenSpec 10\u00a0000 שלבים</text><text>בדיקה 10\u00a0000</text><text>OpenSpec</text>' +
      '<text>10\u00a0000 שורות</text></svg>' +
      '<p>OpenSpec 10\u00a0000 שלבים</p>' +
      '<p title="OpenSpec 10\u00a0000 שלבים">A &amp; B 10\u00a0000 שלבים</p>',
  );
});

await test('Hebrew one-letter prefixes stay attached to inline code while ordinary words keep their space', () => {
  const dictionary = {
    'Откройте файл в': 'פתחו את הקובץ ב-',
    Откройте: 'פתחו ב',
    'Сохраните файл': 'שמרו את הקובץ',
  };
  const source =
    '<p>Откройте файл в <code>design.md</code></p>' +
    '<p>Откройте <code>design.md</code></p>' +
    '<p>Сохраните файл <code>design.md</code></p>';
  assert.equal(
    translateHtml(source, 'he', dictionary),
    '<p>פתחו את הקובץ ב-<code>design.md</code></p>' +
      '<p>פתחו ב<code>design.md</code></p>' +
      '<p>שמרו את הקובץ <code>design.md</code></p>',
  );
});

await test('Hebrew build localization covers untranslated attributes, marked pre, SVG RLM and self-closing text', () => {
  const dictionary = { Label: 'OpenSpec שלום', unused: 'unused' };
  const source =
    '<p title="10 000 שורות" aria-label="בדיקה 10 000">x</p>' +
    '<pre data-i18n-pre="prompt"><code>בדיקה 10 000</code></pre>' +
    '<svg><text>\n  Label</text><text>&quot;שלום&quot; 10 000</text><text/></svg>' +
    '<p>OpenSpec שלום</p><text>OpenSpec שלום</text>';
  assert.equal(
    translateHtml(source, 'he', dictionary),
    '<p title="10\u00a0000 שורות" aria-label="בדיקה 10\u00a0000">x</p>' +
      '<pre data-i18n-pre="prompt"><code>בדיקה 10\u00a0000</code></pre>' +
      '<svg><text>\n  \u200fOpenSpec שלום</text><text>&quot;שלום&quot; 10\u00a0000</text><text/></svg>' +
      '<p>OpenSpec שלום</p><text>OpenSpec שלום</text>',
  );
});

await test('Hebrew grouping skips longer numbers and attaches only real prefixes outside protected text', () => {
  const dictionary = { unused: 'unused' };
  assert.equal(
    translateHtml('<p>בשנת 2026 500 שורות, 10 000 שורות</p>', 'he', dictionary),
    '<p>בשנת 2026 500 שורות, 10\u00a0000 שורות</p>',
  );
  const prefixSource =
    '<p>א <code>x</code></p>' +
    '<p>וב- <code>x</code></p>' +
    '<p>ול- <code>x</code></p>' +
    '<p>שב- <code>x</code></p>' +
    '<p>שמ- <code>x</code></p>' +
    '<p>ב־ <code>x</code></p>' +
    '<p>שלום <code>x</code></p>';
  assert.equal(
    translateHtml(prefixSource, 'he', dictionary),
    '<p>א <code>x</code></p>' +
      '<p>וב-<code>x</code></p>' +
      '<p>ול-<code>x</code></p>' +
      '<p>שב-<code>x</code></p>' +
      '<p>שמ-<code>x</code></p>' +
      '<p>ב־<code>x</code></p>' +
      '<p>שלום <code>x</code></p>',
  );
  const protectedSource =
    '<script>const s = "בדיקה ב <code>x</code>";</script>' +
    '<textarea>בדיקה ב <code>x</code></textarea>';
  assert.equal(translateHtml(protectedSource, 'he', dictionary), protectedSource);
});
