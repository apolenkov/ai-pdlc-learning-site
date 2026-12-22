import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { withoutTags } from '../../lib/html-text.ts';
import { pageOutputPaths } from '../build/pages-route-manifest.ts';
import { planLearningSite } from '../build/build-learning-pages.ts';
import { readPageSource } from '../build/page-parts.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const siteSource = resolve(root, 'docs/pages/sdlc-development');

const maturityPages = [
  'architecture-maturity-map.html',
  'implementation-maturity-map.html',
  'testing-maturity-map.html',
  'release-maturity-map.html',
  'observation-maturity-map.html',
] as const;

const assertRussianImplementationRoute = (
  plan: Awaited<ReturnType<typeof planLearningSite>>,
): void => {
  const implementation = plan.find(
    (entry) => entry.path === 'ru/implementation-maturity-map.html' && 'content' in entry,
  );
  assert.ok(implementation && 'content' in implementation);
  assert.match(
    implementation.content,
    /<a href="\.\/guides\/d1-delivery\.html">Перейти к практикуму разработки/u,
  );
  assert.match(
    implementation.content,
    /<p class="stage-maturity__goal"><strong>Цель:<\/strong> [^<]+<\/p>/u,
    'the implementation map states the stage goal',
  );
  assert.match(
    implementation.content,
    /<a href="\.\/guides\/d1-delivery\.html#lesson-check">Самопроверка практикума →<\/a>/u,
    'the implementation map links to the practicum self-check',
  );
};

await test('the public build publishes addressable maturity maps for stages 03–07', async () => {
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
      new RegExp(`<h1>Ступени зрелости: ${title}</h1>`, 'u'),
      `${path} identifies its PDLC stage`,
    );
    assert.match(
      html,
      new RegExp(`Этап ${number} · PDLC`, 'u'),
      `${path} identifies its position in the PDLC route`,
    );

    const levels = [...html.matchAll(/<section class="maturity-pair"[^>]*>([^]*?)<\/section>/gu)];
    assert.equal(levels.length, 3, `${path} has three cumulative levels`);
    levels.forEach(([, level], index) => {
      assert.ok(level, `${path} level ${index + 1} has rendered content`);
      assert.match(
        level,
        new RegExp(`<h3 id="level-${index + 1}">Ступень ${index + 1} · [^<]+</h3>`, 'u'),
      );
      const textOf = (content: string | undefined): string => withoutTags(content ?? '').trim();
      for (const [section, heading] of [
        ['maturity-practice', `Уровень ${index + 1}`],
        ['maturity-ai', `Уровень ${index + 1}-ИИ`],
      ] as const) {
        const article: string | undefined = level.match(
          new RegExp(`<article class="${section}">([^]*?)<\\/article>`, 'u'),
        )?.[1];
        assert.ok(article, `${path} level ${index + 1} includes ${section}`);
        assert.match(article, new RegExp(`<h4>${heading}(?:[^<]*)</h4>`, 'u'));
        assert.ok(
          textOf(article.match(/<p>([^]*?)<\/p>/u)?.[1]).length >= 35,
          `${path} level ${index + 1} has a concrete ${section} practice`,
        );
      }
      const check = level.match(/<p class="maturity-check">([^]*?)<\/p>/u)?.[1];
      assert.ok(textOf(check).length >= 35, `${path} level ${index + 1} has a human check`);
      assert.equal(
        level.match(/class="maturity-check"/gu)?.length,
        1,
        `${path} level ${index + 1} presents one shared human check`,
      );
      const next = textOf(
        level.match(
          /<p class="maturity-next"><strong>Следующий шаг\.<\/strong> ([^]*?)<\/p>/u,
        )?.[1],
      );
      assert.ok(next.length >= 25, `${path} level ${index + 1} has a concrete next action`);
    });

    assert.match(
      html,
      /<a href="\.\/guides\/index\.html#maturity-levels">/u,
      `${path} links to accepted analysis levels`,
    );
    assert.doesNotMatch(
      html,
      /<nav class="stage-maturity__next"[^>]*>[\s\S]*?<a[^>]*href="\.\/#sdlc"/u,
      `${path} keeps the map link in the shared menu only`,
    );
  }

  assertRussianImplementationRoute(plan);
});

await test('English maturity maps preserve stage identity and all three levels', async () => {
  const plan = await planLearningSite();
  const englishStages = [
    ['03', 'Architecture and design', 'architecture-maturity-map.html'],
    ['04', 'Implementation', 'implementation-maturity-map.html'],
    ['05', 'Testing', 'testing-maturity-map.html'],
    ['06', 'Release', 'release-maturity-map.html'],
    ['07', 'Observation', 'observation-maturity-map.html'],
  ] as const;
  for (const [number, title, path] of englishStages) {
    const page = plan.find((entry) => entry.path === `en/${path}` && 'content' in entry);
    assert.ok(page && 'content' in page, `en/${path} has a page`);
    assert.match(page.content, new RegExp(`<h1>Maturity levels: ${title}</h1>`, 'u'));
    assert.match(page.content, new RegExp(`Stage ${number} · PDLC`, 'u'));
    const levels = [
      ...page.content.matchAll(/<section class="maturity-pair"[^>]*>([^]*?)<\/section>/gu),
    ];
    assert.equal(levels.length, 3, `en/${path} retains all maturity levels`);
    levels.forEach(([, level], index) => {
      assert.match(
        level ?? '',
        new RegExp(`<h3 id="level-${index + 1}">Level ${index + 1} · [^<]+</h3>`, 'u'),
      );
      for (const section of ['maturity-practice', 'maturity-ai']) {
        const article = level?.match(
          new RegExp(`<article class="${section}">([^]*?)<\\/article>`, 'u'),
        )?.[1];
        assert.ok(article, `en/${path} level ${index + 1} includes ${section}`);
        assert.ok(withoutTags(article.match(/<p>([^]*?)<\/p>/u)?.[1] ?? '').trim().length >= 35);
      }
      assert.match(level ?? '', /<p class="maturity-check">[^]*?<\/p>/u);
      const next = level?.match(/<p class="maturity-next">([^]*?)<\/p>/u)?.[1];
      assert.ok(
        withoutTags(next ?? '').trim().length >= 25,
        `en/${path} level ${index + 1} has a concrete next action`,
      );
    });
    assert.match(page.content, /href="\.\/guides\/index\.html#maturity-levels"/u);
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
  const guideHome = await readPageSource(resolve(siteSource, 'guides/index.html'));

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

  assert.match(
    landing.content,
    /\/ai-pdlc-learning-site\/en\/guides\/index\.html#maturity-levels/u,
  );
  assert.match(landing.content, /\/ai-pdlc-learning-site\/en\/guides\/index\.html/u);
  assert.match(landing.content, /\/ai-pdlc-learning-site\/en\/guides\/d1-delivery\.html/u);
  assert.match(guideHome, /id="maturity-levels"/u);
});

await test('maturity maps label nearby practice honestly and name stages without their own lesson', async () => {
  const plan = await planLearningSite();
  const page = (path: string): string => {
    const entry = plan.find((item) => item.path === `ru/${path}` && 'content' in item);
    assert.ok(entry && 'content' in entry, `ru/${path}`);
    return entry.content;
  };
  assert.match(
    page('architecture-maturity-map.html'),
    /href="\.\/guides\/a1-architecture\.html">Практика: архитектура и дизайн →<\/a>/u,
  );
  assert.doesNotMatch(
    page('architecture-maturity-map.html'),
    /stage-maturity__note|guides\/s3-openspec\.html/u,
  );
  assert.match(
    page('implementation-maturity-map.html'),
    /href="\.\/guides\/d1-delivery\.html">Перейти к практикуму разработки →<\/a>/u,
  );
  assert.doesNotMatch(page('implementation-maturity-map.html'), /stage-maturity__note/u);
  assert.match(
    page('testing-maturity-map.html'),
    /href="\.\/guides\/t1-testing\.html">Практика: тестирование и доказательства →<\/a>/u,
  );
  assert.doesNotMatch(
    page('testing-maturity-map.html'),
    /stage-maturity__note|guides\/d1-delivery\.html/u,
  );
  assert.match(
    page('release-maturity-map.html'),
    /href="\.\/guides\/r1-release\.html">Практика: решение о выпуске →<\/a>/u,
  );
  assert.doesNotMatch(
    page('release-maturity-map.html'),
    /stage-maturity__note|guides\/(?:s3-openspec|d1-delivery|p4-metarepository)\.html/u,
    'release-maturity-map.html: no misleading practice link',
  );
  assert.match(
    page('observation-maturity-map.html'),
    /href="\.\/guides\/o1-observation\.html">Практика: наблюдение за результатом →<\/a>/u,
  );
  assert.doesNotMatch(
    page('observation-maturity-map.html'),
    /stage-maturity__note|guides\/(?:s3-openspec|d1-delivery|p4-metarepository)\.html/u,
    'observation-maturity-map.html: no misleading practice link or missing-lesson note',
  );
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
        const mapHome = mode === 'public' ? './' : './../';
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
          map.content.includes('data-nav-item="intent" href="./guides/intent.html"'),
          `${mode}${suffix} navigation opens the intent course from the site root`,
        );
        assert.ok(
          map.content.includes('data-nav-item="analysis" href="./guides/index.html"'),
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
