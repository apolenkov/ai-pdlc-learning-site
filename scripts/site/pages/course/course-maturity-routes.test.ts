import '../../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { withoutTags } from '../../../lib/html-text.ts';
import { planLearningSite } from '../../build/build-learning-pages.ts';
import { pageOutputPaths } from '../../build/pages/pages-route-manifest.ts';
import { COURSE_STAGES } from '../../navigation/course-map/course-stages.ts';

const maturityPages = [
  'analysis-maturity-map.html',
  'architecture-maturity-map.html',
  'implementation-maturity-map.html',
  'testing-maturity-map.html',
  'release-maturity-map.html',
  'observation-maturity-map.html',
] as const;

/** Every level names its criterion once; a map of the site says who decides at each level or nowhere. */
const assertLevel = (
  level: string,
  { index, name, words }: { index: number; name: string; words: readonly string[] },
): void => {
  const [levelWord = '', withAi = ''] = words;
  assert.match(
    level,
    new RegExp(`<h3 id="level-${index + 1}">${levelWord} ${index + 1} · [^<]+</h3>`, 'u'),
    name,
  );
  for (const [section, heading] of [
    ['maturity-practice', `${levelWord} ${index + 1}`],
    ['maturity-ai', withAi.replace('#', String(index + 1))],
  ] as const) {
    const article = new RegExp(`<article class="${section}">([^]*?)</article>`, 'u').exec(
      level,
    )?.[1];
    assert.ok(article, `${name}: ${section}`);
    assert.match(article, new RegExp(`<h4>${heading}(?:[^<]*)</h4>`, 'u'), name);
    const practice = withoutTags(/<p>([^]*?)<\/p>/u.exec(article)?.[1] ?? '').trim();
    assert.ok(practice.length >= 30, `${name}: a concrete ${section} practice`);
  }
  const checks = [...level.matchAll(/<p class="maturity-check">([^]*?)<\/p>/gu)];
  // The analysis levels are checked by people in one sentence above the levels.
  assert.equal(checks.length, name.includes('analysis') ? 0 : 1, `${name}: human check`);
  for (const [, check = ''] of checks) assert.ok(withoutTags(check).trim().length >= 35, name);
  assert.doesNotMatch(level, /maturity-next|<a\b/u, `${name}: no way out of the levels`);
};

await test('the public build publishes addressable maturity maps for stages 02–07', async () => {
  const plan = await planLearningSite();
  const plannedPaths = new Set(plan.map((entry) => entry.path));

  for (const path of maturityPages) {
    assert.ok(pageOutputPaths.includes(path), `${path} is in the site route manifest`);
    for (const locale of ['en', 'ru'] as const) {
      const localizedPath = `${locale}/${path}`;
      assert.ok(
        plannedPaths.has(localizedPath),
        `${localizedPath} is emitted by the public site build`,
      );
      assert.ok(plan.some((entry) => entry.path === localizedPath && 'content' in entry));
    }
    const previousAddress = plan.find((entry) => entry.path === path && 'content' in entry);
    assert.ok(previousAddress && 'content' in previousAddress);
    assert.match(
      previousAddress.content,
      new RegExp(`url=[^"]*ru/${path.replaceAll('/', '\\\\/')}`, 'u'),
    );
  }

  const stageIdentity = [
    ['02', 'Анализ требований', 'analysis-maturity-map.html'],
    ['03', 'Архитектура и дизайн', 'architecture-maturity-map.html'],
    ['04', 'Реализация', 'implementation-maturity-map.html'],
    ['05', 'Тестирование', 'testing-maturity-map.html'],
    ['06', 'Выпуск', 'release-maturity-map.html'],
    ['07', 'Наблюдение', 'observation-maturity-map.html'],
  ] as const;

  for (const [number, title, path] of stageIdentity) {
    const page = plan.find((entry) => entry.path === `ru/${path}` && 'content' in entry);
    assert.ok(page && 'content' in page, `${path} has generated page content`);
    const html = page.content;
    assert.match(
      html,
      new RegExp(`<h1>Уровень зрелости: ${title}</h1>`, 'u'),
      `${path} identifies its PDLC stage`,
    );
    assert.match(
      html,
      new RegExp(`Этап ${number} · PDLC`, 'u'),
      `${path} identifies its position in the PDLC route`,
    );

    const levels = [...html.matchAll(/<section class="maturity-pair"[^>]*>([^]*?)<\/section>/gu)];
    assert.equal(levels.length, 3, `${path} has three cumulative levels`);
    levels.forEach(([, level = ''], index) => {
      const name = `${path} level ${index + 1}`;
      assertLevel(level, { index, name, words: ['Уровень', 'Уровень #-ИИ'] });
    });
    assert.doesNotMatch(html, /ступен/iu, `${path} says «уровень» everywhere`);
  }
});

await test('English maturity maps preserve stage identity and all three levels', async () => {
  const plan = await planLearningSite();
  const englishStages = [
    ['02', 'Requirements analysis', 'analysis-maturity-map.html'],
    ['03', 'Architecture and design', 'architecture-maturity-map.html'],
    ['04', 'Implementation', 'implementation-maturity-map.html'],
    ['05', 'Testing', 'testing-maturity-map.html'],
    ['06', 'Release', 'release-maturity-map.html'],
    ['07', 'Monitoring', 'observation-maturity-map.html'],
  ] as const;
  for (const [number, title, path] of englishStages) {
    const page = plan.find((entry) => entry.path === `en/${path}` && 'content' in entry);
    assert.ok(page && 'content' in page, `en/${path} has a page`);
    assert.match(page.content, new RegExp(`<h1>Maturity level: ${title}</h1>`, 'u'));
    assert.match(page.content, new RegExp(`Stage ${number} · PDLC`, 'u'));
    const levels = [
      ...page.content.matchAll(/<section class="maturity-pair"[^>]*>([^]*?)<\/section>/gu),
    ];
    assert.equal(levels.length, 3, `en/${path} retains all maturity levels`);
    levels.forEach(([, level = ''], index) => {
      const name = `en/${path} level ${index + 1}`;
      assertLevel(level, { index, name, words: ['Level', 'Level # with AI'] });
    });
    assert.doesNotMatch(page.content, /href="\.\/#sdlc">← PDLC map<\/a>/u);
  }
});

await test('the PDLC map opens each maturity map and keeps the existing course routes', async () => {
  const plan = await planLearningSite();
  const landing = plan.find((entry) => entry.path === 'index.html' && 'content' in entry);
  const englishLanding = plan.find((entry) => entry.path === 'en/index.html' && 'content' in entry);
  const russianLanding = plan.find((entry) => entry.path === 'ru/index.html' && 'content' in entry);
  assert.ok(landing && 'content' in landing);
  assert.ok(englishLanding && 'content' in englishLanding);
  assert.ok(russianLanding && 'content' in russianLanding);

  for (const path of maturityPages) {
    assert.ok(
      landing.content.includes(`/ai-pdlc-learning-site/en/${path}`),
      `root English landing links to ${path}`,
    );
    assert.ok(
      englishLanding.content.includes(`href="./${path}"`),
      `English landing links to ${path}`,
    );
    assert.ok(
      russianLanding.content.includes(`href="./${path}"`),
      `Russian landing links to ${path}`,
    );
  }

  assert.ok(landing.content.includes('/ai-pdlc-learning-site/en/intent-maturity-map.html'));
  assert.match(landing.content, /\/ai-pdlc-learning-site\/en\/guides\/index\.html/u);
  assert.match(landing.content, /\/ai-pdlc-learning-site\/en\/guides\/d1-delivery\.html/u);
});

const ANCHOR = /<a\b[^>]*\shref="([^"]+)"/gu;
const addressesIn = (html: string): string[] =>
  [...html.matchAll(ANCHOR)].map(([, href = '']) => href);

await test('the text of a maturity map has no links; the switch leads to the learning of its stage', async () => {
  const plan = await planLearningSite();
  for (const locale of ['en', 'ru', 'he'])
    for (const { levels, learning } of COURSE_STAGES) {
      const path = `${locale}/${levels}`;
      const entry = plan.find((item) => item.path === path && 'content' in item);
      assert.ok(entry && 'content' in entry, path);
      const body = entry.content
        .replace(/<head>[\s\S]*?<\/head>/u, '')
        .replace(/<nav\b[^>]*data-global-nav[\s\S]*?<\/nav>/u, '');
      const partSwitch = /<nav class="part-switch"[\s\S]*?<\/nav>/gu;
      const switches = body.match(partSwitch) ?? [];
      assert.equal(switches.length, 1, `${path}: one switch`);
      assert.deepEqual(addressesIn(switches.join('')), [`./${learning}`, `./${levels}`], path);
      // The skip link and the arrow back to the start of the page move inside the page only.
      assert.deepEqual(
        addressesIn(body.replace(partSwitch, '')).filter((href) => !/^#[\w-]+$/u.test(href)),
        [],
        `${path}: links in the text`,
      );
      const main = /<main\b[\s\S]*?<\/main>/u.exec(body)?.[0];
      assert.ok(main, `${path}: main`);
      assert.deepEqual(addressesIn(main), [], `${path}: links inside the levels`);
    }
});

await test('maturity maps retain working shared navigation in both course build modes', async () => {
  const original = process.env.COURSE_NAV;
  try {
    for (const mode of ['public', 'nested'] as const) {
      process.env.COURSE_NAV = mode;
      const plan = await planLearningSite();
      const locales: readonly ('' | 'en' | 'ru')[] = mode === 'public' ? ['en', 'ru'] : [''];
      for (const locale of locales) {
        const pagePath = locale
          ? `${locale}/architecture-maturity-map.html`
          : 'architecture-maturity-map.html';
        const map = plan.find((entry) => entry.path === pagePath && 'content' in entry);
        assert.ok(map && 'content' in map);
        const stylesheetHome = './';
        const mapHome = mode === 'public' ? './' : '../../';
        const suffix = locale ? ` ${locale}` : '';
        assert.match(
          map.content,
          /data-global-nav/u,
          `${mode}${suffix} map includes shared navigation`,
        );
        if (mode === 'nested')
          assert.doesNotMatch(
            map.content,
            /class="language-switch"/u,
            'nested build remains single-language',
          );
        assert.ok(
          map.content.includes(`href="${stylesheetHome}site-nav.css"`),
          `${mode}${suffix} navigation stylesheet resolves from the map route`,
        );
        assert.ok(
          map.content.includes(`href="${stylesheetHome}atmosphere.css"`),
          `${mode}${suffix} page stylesheet resolves from the map route`,
        );
        assert.ok(
          map.content.includes(`data-nav-item="map" href="${mapHome}#sdlc"`),
          `${mode}${suffix} navigation returns to the appropriate PDLC map`,
        );
        assert.ok(
          map.content.includes('id="menu-stage-1-learning" href="./guides/intent.html"'),
          `${mode}${suffix} navigation opens the intent course from the site root`,
        );
        assert.ok(
          map.content.includes('id="menu-stage-2-learning" href="./guides/index.html"'),
          `${mode}${suffix} navigation opens the analysis course from the site root`,
        );
        assert.ok(
          map.content.includes(`data-nav-item="reference" href="${mapHome}#help"`),
          `${mode}${suffix} navigation opens help from the catalog root`,
        );
      }
    }
  } finally {
    if (original === undefined) delete process.env.COURSE_NAV;
    else process.env.COURSE_NAV = original;
  }
});
