import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';

import { EXAMPLE_MARKDOWN } from '../guides/guide-content.ts';
import { withoutTags } from '../lib/html-text.ts';
import { openBuiltSitePage } from '../site/pages/browser-test-support.ts';
import {
  compareLiteralNodes,
  extractMarkdownArtifactIdentifiers,
  extractMarkdownLiteralRuns,
  type LiteralMismatch,
  type LiteralNode,
} from './bilingual-literals.ts';
import { PUBLIC_COURSE_PAGES } from './public-course-pages.ts';
import { isRussianCode } from './russian-catalog-test-support.ts';
const guideRoot = resolve(process.cwd(), 'docs/pages/sdlc-development/guides');
const templatePre = (...ids: number[]) => new Map(ids.map((i) => [i, 'template' as const]));
const translatedTemplatePreAllowlist = new Map<string, ReadonlyMap<number, 'template' | 'prompt'>>([
  ['guides/examples/credit-calculator-intents/intent-template.html', new Map([[0, 'template']])],
  ['guides/p4-metarepository.html', new Map([[22, 'template']])],
  [
    'guides/s1-git.html',
    new Map([
      [11, 'prompt'],
      [29, 'prompt'],
    ]),
  ],
  [
    'guides/s2-review.html',
    new Map([
      [0, 'template'],
      [7, 'template'],
      [25, 'prompt'],
      [26, 'template'],
      [45, 'template'],
      [47, 'template'],
      [48, 'prompt'],
      [58, 'prompt'],
    ]),
  ],
  [
    'guides/s3-openspec.html',
    new Map([
      [0, 'template'],
      [17, 'template'],
      [75, 'template'],
      [81, 'template'],
      [84, 'prompt'],
      [96, 'prompt'],
    ]),
  ],
  [
    'guides/s4a-new.html',
    new Map([
      [2, 'prompt'],
      [5, 'prompt'],
      [12, 'prompt'],
    ]),
  ],
  [
    'guides/s4b-legacy.html',
    new Map([
      [2, 'prompt'],
      [9, 'prompt'],
    ]),
  ],
  ['guides/i2-bounds.html', new Map([[1, 'template']])],
  ['guides/i3-plan.html', new Map([[2, 'template']])],
  ['guides/i4-accept.html', new Map([[23, 'template']])],
  ['guides/a1-architecture.html', templatePre(0, 1, 3, 4)],
  ['guides/t1-testing.html', templatePre(0, 1, 7, 8)],
  ['guides/r1-release.html', templatePre(0, 1, 10, 11)],
  ['guides/o1-observation.html', templatePre(0, 1, 3, 4)],
  ['guides/d1-delivery.html', new Map([[9, 'prompt'], [10, 'prompt'], ...templatePre(11, 12, 23)])],
  [
    'guides/s4-product.html',
    new Map([
      [13, 'prompt'],
      [17, 'prompt'],
      [18, 'template'],
      [19, 'prompt'],
      [20, 'prompt'],
      [21, 'prompt'],
      [22, 'prompt'],
      [23, 'prompt'],
      [24, 'prompt'],
      [36, 'prompt'],
      [37, 'template'],
      [54, 'prompt'],
    ]),
  ],
  [
    'corporate-resources.html',
    new Map([
      [0, 'template'],
      [1, 'template'],
    ]),
  ],
]);
const translatedInlinePromptAllowlist = new Map<string, ReadonlyMap<number, ReadonlySet<string>>>([
  [
    'corporate-resources.html',
    new Map(
      [46, 52].map((ordinal) => [
        ordinal,
        new Set(['Ответь ровно: подключение работает', 'Reply exactly: connection works']),
      ]),
    ).set(
      39,
      new Set(['/openspec покажи состояние изменения', '/openspec show the change status']),
    ),
  ],
  [
    'guides/s3-openspec.html',
    new Map([
      [
        133,
        new Set([
          '/openspec покажи состояние add-reset-and-years-term',
          '/openspec show the status of add-reset-and-years-term',
        ]),
      ],
    ]),
  ],
]);

const setOf = (...ids: number[]) => new Set(ids);
/** Examples without a marker: the English page shows the English text, the Russian page the Russian one. */
const exampleTextByRoute = new Map<string, ReadonlySet<number>>([
  ['guides/p3-sdd.html', setOf(0)],
  ['guides/s4-team.html', setOf(5, 6)],
  ['guides/i4-accept.html', setOf(3)],
  ['guides/i2-bounds.html', setOf(0, 2)],
  ['guides/p1-zachem.html', setOf(0, 1)],
  ['guides/s4-product.html', setOf(14, 50)],
  ['guides/s3-openspec.html', setOf(29, 30, 31, 91)],
  ['guides/i3-plan.html', setOf(0, 1)],
  ['guides/s1-git.html', setOf(10, 19, 20)],
  ['guides/s4a-new.html', setOf(3, 4)],
  ['guides/p2-git.html', setOf(2)],
  ['guides/i1-effect.html', setOf(0, 1)],
  ['guides/s2-review.html', setOf(23, 24, 54)],
  ['guides/examples/intent-markdown/intent.html', setOf(0, 1)],
  ['guides/examples/legacy-calculator/baseline-current-state.html', setOf(0)],
]);

const markAllowedPreNodes = (
  nodes: readonly LiteralNode[],
  allowed: ReadonlyMap<number, 'template' | 'prompt'>,
): LiteralNode[] => {
  let preOrdinal = 0;
  return nodes.map((node) => {
    const marker = node.tag === 'pre' ? allowed.get(preOrdinal++) : undefined;
    return marker ? { ...node, marker } : node;
  });
};
const numericFacts = (value: string): { dates: string[]; digits: string[] } => {
  let remaining = value.replace(/(?<![\p{L}\p{N}_])на первом шаге(?![\p{L}\p{N}_])/giu, 'step 1');
  const dates: string[] = [];
  const datePatterns = [
    /(?<!\d)(\d{1,2})\.(\d{1,2})\.(\d{4})(?!\d)/gu,
    /(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/gu,
  ];
  for (const [index, pattern] of datePatterns.entries()) {
    remaining = remaining.replace(pattern, (...args: unknown[]) => {
      const day = String(index === 0 ? args[1] : args[3]).padStart(2, '0');
      const month = String(index === 0 ? args[2] : args[2]).padStart(2, '0');
      const year = String(index === 0 ? args[3] : args[1]);
      dates.push(`${year}-${month}-${day}`);
      return ' ';
    });
  }
  const numberPattern =
    /(?<![\p{L}\p{N}_])[-−]?(?:\d{1,3}(?:[ \u00a0\u202f,]\d{3})+|\d+)(?:[.,]\d+)?(?![\p{L}\p{N}_])/gu;
  const digits = [...remaining.matchAll(numberPattern)].map((match) => normalizeNumber(match[0]));
  return {
    dates,
    digits,
  };
};

const normalizeNumber = (value: string): string => {
  const sign = value.startsWith('-') || value.startsWith('−') ? '-' : '';
  const unsigned = value.replace(/^[-−]/u, '').replace(/[ \u00a0\u202f]/gu, '');
  const lastComma = unsigned.lastIndexOf(',');
  const lastDot = unsigned.lastIndexOf('.');
  const decimalIndex = Math.max(lastComma, lastDot);
  const decimalMark = decimalIndex < 0 ? '' : unsigned[decimalIndex]!;
  const decimalDigits = decimalIndex < 0 ? 0 : unsigned.length - decimalIndex - 1;
  const isGroupedInteger = decimalDigits === 3 && /[,.]/u.test(unsigned);
  if (!decimalMark || isGroupedInteger) return sign + unsigned.replace(/[,.]/gu, '');
  const integer = unsigned.slice(0, decimalIndex).replace(/[,.]/gu, '');
  const fraction = unsigned.slice(decimalIndex + 1);
  return `${sign}${integer}.${fraction}`;
};
const sortedMarkdownParts = async (directory: string, extension: RegExp): Promise<string[]> =>
  (await readdir(resolve(guideRoot, directory)))
    .filter((name) => extension.test(name))
    .sort()
    .map((name) => resolve(guideRoot, directory, name));

const htmlTextForNumbers = (html: string): string =>
  withoutTags(
    html.replace(/<br\b[^>]*>|<\/(?:p|div|li|tr|td|th|h[1-6]|dt|dd|section|article)\s*>/giu, ' '),
  ).replace(/&nbsp;|&#160;/giu, ' ');

const downloadablePreBody = (markdown: string, ordinal: number): string => {
  const pre = extractMarkdownLiteralRuns(markdown).filter((node) => node.tag === 'pre')[ordinal];
  assert.ok(pre, `download contains pre block ${ordinal}`);
  return pre.text
    .replace(/^```[^\n]*\n/u, '')
    .replace(/\n```\s*$/u, '')
    .trimEnd();
};

await test('authored English Markdown preserves source code and artifact identifiers', async () => {
  const pairs = await Promise.all(
    EXAMPLE_MARKDOWN.map(async (sourcePath) => {
      const russianPath = sourcePath.replace(/\.md$/u, '.ru.md');
      const [russian, english] = await Promise.all([
        readFile(resolve(guideRoot, russianPath), 'utf8'),
        readFile(resolve(guideRoot, sourcePath), 'utf8'),
      ]);
      return { sourcePath, russian, english };
    }),
  );

  const metarepositoryRussian = [
    readFile(resolve(guideRoot, 'metarepository.ru.md'), 'utf8'),
    ...(await sortedMarkdownParts('metarepository', /\.ru\.md$/u)).map((path) =>
      readFile(path, 'utf8'),
    ),
  ];
  const metarepositoryEnglish = [
    readFile(resolve(guideRoot, 'metarepository.md'), 'utf8'),
    ...(await sortedMarkdownParts('metarepository', /^[^.]+\.md$/u)).map((path) =>
      readFile(path, 'utf8'),
    ),
  ];
  const [russianMeta, englishMeta] = await Promise.all([
    Promise.all(metarepositoryRussian),
    Promise.all(metarepositoryEnglish),
  ]);
  pairs.push({
    sourcePath: 'metarepository.md',
    russian: russianMeta.join(''),
    english: englishMeta.join(''),
  });

  for (const { sourcePath, russian, english } of pairs) {
    assert.deepEqual(
      numericFacts(english),
      numericFacts(russian),
      `${sourcePath}: numeric values must be preserved (date order and decimal separators may differ)`,
    );
    const route =
      sourcePath === 'metarepository.md'
        ? 'guides/p4-metarepository.html'
        : sourcePath.replace(/^examples\//u, 'guides/examples/').replace(/\.md$/u, '.html');
    const allowedPreText = translatedTemplatePreAllowlist.get(route);
    const exampleText = exampleTextByRoute.get(route);
    const markdownLiteralMismatches = compareLiteralNodes(
      allowedPreText
        ? markAllowedPreNodes(extractMarkdownLiteralRuns(english), allowedPreText)
        : extractMarkdownLiteralRuns(english),
      allowedPreText
        ? markAllowedPreNodes(extractMarkdownLiteralRuns(russian), allowedPreText)
        : extractMarkdownLiteralRuns(russian),
      {
        isTranslation: isRussianCode,
        ...(allowedPreText && { allowedPreText }),
        ...(exampleText && { exampleText }),
      },
    );
    assert.deepEqual(
      markdownLiteralMismatches,
      [],
      `${sourcePath}: code and non-allowlisted pre content must be byte-identical`,
    );
    assert.deepEqual(
      extractMarkdownArtifactIdentifiers(english).sort(),
      extractMarkdownArtifactIdentifiers(russian).sort(),
      `${sourcePath}: file, path, and branch names must remain unchanged in prose`,
    );
  }

  const [russianHtml, englishHtml] = await Promise.all([
    readFile(resolve(guideRoot, 'examples/legacy-calculator/confluence-page.ru.html'), 'utf8'),
    readFile(resolve(guideRoot, 'examples/legacy-calculator/confluence-page.html'), 'utf8'),
  ]);
  assert.deepEqual(
    numericFacts(htmlTextForNumbers(englishHtml)),
    numericFacts(htmlTextForNumbers(russianHtml)),
    'confluence-page.html: numeric values must be preserved',
  );
});

await test('literal checks catch a changed branch or filename in prose', () => {
  const russian = 'Ветку `feat/1170-landing` и файл intent.md оставьте без изменений.';
  const changed = 'Ветку `feat, 1170-landing` и файл intent, md оставьте без изменений.';
  assert.notDeepEqual(
    extractMarkdownArtifactIdentifiers(changed).sort(),
    extractMarkdownArtifactIdentifiers(russian).sort(),
  );
});

await test('literal checks catch a changed number inside a code span', () => {
  const original = extractMarkdownLiteralRuns('Run `git log -n 24 --oneline`.');
  const changed = extractMarkdownLiteralRuns('Run `git log -n 42 --oneline`.');
  assert.notDeepEqual(compareLiteralNodes(original, changed), []);
});

await test('literal checks catch changed command output in a fenced block', () => {
  const original = extractMarkdownLiteralRuns('```text\nRows: 120\n```\n');
  const changed = extractMarkdownLiteralRuns('```text\nRows: 12\n```\n');
  assert.notDeepEqual(compareLiteralNodes(original, changed), []);
});

await test('numeric checks preserve the order of prose values', () => {
  assert.notDeepEqual(
    numericFacts('The input was 42 and the result was 25.'),
    numericFacts('The input was 25 and the result was 42.'),
  );
});

await test('pre translation exceptions preserve executable content and stay opt-in', () => {
  const source: LiteralNode[] = [
    { tag: 'pre', marker: 'template', text: 'Prompt text\n`intent.md`\n' },
    { tag: 'pre', text: 'git status --short\n' },
  ];
  const translated: LiteralNode[] = [
    { tag: 'pre', marker: 'template', text: 'Prompt in English\n`intent.md`\n' },
    { tag: 'pre', text: 'git status --porcelain\n' },
  ];
  assert.deepEqual(
    compareLiteralNodes(translated, source, {
      allowedPreText: new Map([[0, 'template']]),
    }),
    [{ index: 1, english: translated[1], russian: source[1] }],
    'only the selected human template can vary; executable pre text remains exact',
  );
  assert.notDeepEqual(compareLiteralNodes(translated, source), []);
  assert.notDeepEqual(
    compareLiteralNodes(source, source, { allowedPreText: new Map([[0, 'template']]) }),
    [],
    'an allowlisted block must contain translated text, not only a marker',
  );
  const changedCommand: LiteralNode[] = [
    { tag: 'pre', marker: 'template', text: 'Prompt in English\n`git status --porcelain`\n' },
    source[1]!,
  ];
  assert.notDeepEqual(
    compareLiteralNodes(changedCommand, source, {
      allowedPreText: new Map([[0, 'template']]),
    }),
    [],
    'a translated template cannot change a command inside its allowed pre',
  );
  const sourcePrompt: LiteralNode[] = [
    { tag: 'code', marker: 'prompt', text: 'Ответь ровно: подключение работает' },
  ];
  const translatedPrompt: LiteralNode[] = [
    { tag: 'code', marker: 'prompt', text: 'Reply exactly: connection works' },
  ];
  const promptAllowance = new Map([
    [0, new Set(['Ответь ровно: подключение работает', 'Reply exactly: connection works'])],
  ]);
  assert.deepEqual(
    compareLiteralNodes(translatedPrompt, sourcePrompt, {
      allowedInlinePromptText: promptAllowance,
    }),
    [],
  );
  assert.notDeepEqual(
    compareLiteralNodes(
      [{ tag: 'code', marker: 'prompt', text: 'Run `git status`' }],
      sourcePrompt,
      { allowedInlinePromptText: promptAllowance },
    ),
    [],
  );
});

await test('an example without a marker has its own text in each language and the same commands', () => {
  const russian: LiteralNode[] = [
    { tag: 'pre', text: '## Проблема\nФайл `intent.md`, папка <имя>\n' },
  ];
  const english: LiteralNode[] = [
    { tag: 'pre', text: '## Problem\nThe file `intent.md`, folder <name>\n' },
  ];
  const options = { exampleText: new Set([0]) };
  assert.deepEqual(compareLiteralNodes(english, russian, options), []);
  assert.notDeepEqual(
    compareLiteralNodes(english, russian),
    [],
    'only a listed example may differ',
  );
  assert.notDeepEqual(
    compareLiteralNodes([{ tag: 'pre', text: 'The file `plan.md`\n' }], russian, options),
    [],
    'a changed file name is still an error',
  );
  assert.notDeepEqual(
    compareLiteralNodes(russian, russian, options),
    [],
    'Russian text left on the English page is an error',
  );
});

/** Ordinal of a mismatched node among nodes with the same tag, as allowlists count them. */
const tagOrdinal = (nodes: LiteralNode[], mismatch: LiteralMismatch, tag: 'code' | 'pre') =>
  mismatch.english?.tag === tag
    ? nodes.slice(0, mismatch.index + 1).filter((node) => node.tag === tag).length - 1
    : undefined;

/** A translated prompt or template must not stay Russian on an English page. */
const russianMarkedLiterals = (route: string, nodes: LiteralNode[]) => {
  const russian = nodes.filter((node) => node.marker && /[\u0400-\u04ff]/u.test(node.text));
  return russian.length
    ? { route, mismatches: russian.map((english) => ({ index: -1, english, russian: undefined })) }
    : undefined;
};

await test('the built DOM preserves code and pre text across all 51 EN/RU route pairs', async (t) => {
  const { output, origin, page } = await openBuiltSitePage(t, 'bilingual-literal-dom-');

  const routes = PUBLIC_COURSE_PAGES;
  assert.equal(routes.length, 51);
  const failures: { route: string; mismatches: LiteralMismatch[] }[] = [];
  for (const route of routes) {
    const localeNodes: LiteralNode[][] = [];
    for (const locale of ['en', 'ru'] as const) {
      const outputPath = locale === 'en' && route === 'index.html' ? route : `${locale}/${route}`;
      await page.goto(`${origin}/${outputPath}`, { waitUntil: 'domcontentloaded' });
      await page.waitForNetworkIdle({ idleTime: 100, timeout: 5_000 });
      await page.evaluate(
        () =>
          new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          ),
      );
      localeNodes.push(
        await page.$$eval('pre,code:not(pre code)', (elements) =>
          elements.map((element) => {
            const tag: 'code' | 'pre' = element.tagName.toLowerCase() === 'code' ? 'code' : 'pre';
            const marker = element.getAttribute(
              tag === 'pre' ? 'data-i18n-pre' : 'data-i18n-inline',
            );
            return { tag, text: element.textContent ?? '', ...(marker ? { marker } : {}) };
          }),
        ),
      );
    }
    if (route === 'guides/p4-metarepository.html') {
      const englishMarkdown = await readFile(join(output, 'en/guides/metarepository.md'), 'utf8');
      const russianMarkdown = await readFile(join(output, 'ru/guides/metarepository.md'), 'utf8');
      assert.equal(
        localeNodes[0]!.filter((node) => node.tag === 'pre')[22]?.text.trimEnd(),
        downloadablePreBody(englishMarkdown, 22),
        'the rendered EN task-contract pre matches the downloaded Markdown content',
      );
      assert.equal(
        localeNodes[1]!.filter((node) => node.tag === 'pre')[22]?.text.trimEnd(),
        downloadablePreBody(russianMarkdown, 22),
        'the rendered RU task-contract pre matches the downloaded Markdown content',
      );
    }
    const russianMarked = russianMarkedLiterals(route, localeNodes[0]!);
    if (russianMarked) failures.push(russianMarked);
    const allowedPreText = translatedTemplatePreAllowlist.get(route);
    const allowedInlinePromptText = translatedInlinePromptAllowlist.get(route);
    const exampleText = exampleTextByRoute.get(route);
    const mismatches = compareLiteralNodes(localeNodes[0]!, localeNodes[1]!, {
      rejectUnexpectedMarkers: true,
      isTranslation: isRussianCode,
      ...(allowedPreText && { allowedPreText }),
      ...(allowedInlinePromptText && { allowedInlinePromptText }),
      ...(exampleText && { exampleText }),
    });
    if (mismatches.length)
      failures.push({
        route,
        mismatches: mismatches.slice(0, 8).map((mismatch) => ({
          ...mismatch,
          preOrdinal: tagOrdinal(localeNodes[0]!, mismatch, 'pre'),
          codeOrdinal: tagOrdinal(localeNodes[0]!, mismatch, 'code'),
        })),
      });
  }
  assert.deepEqual(failures, [], JSON.stringify(failures, null, 2));
});

await test('a sentence-final period does not change a literal file path', () => {
  assert.deepEqual(
    extractMarkdownArtifactIdentifiers('Прочитай только <ROOT>/.agents/skills/setup/SKILL.md.'),
    extractMarkdownArtifactIdentifiers('Read only <ROOT>/.agents/skills/setup/SKILL.md in full.'),
  );
});
