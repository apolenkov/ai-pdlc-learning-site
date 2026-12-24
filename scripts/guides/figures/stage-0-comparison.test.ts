import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import test from 'node:test';

import { withoutTags } from '../../lib/html-text.ts';
import { readPageSource } from '../../site/build/pages/page-parts.ts';
import { renderGuide } from '../learner-guide/learner-guide-test-support.ts';

await test('preparation 1 compares Confluence with Markdown and Git, AI agents first', async () => {
  const html = await renderGuide('0');
  const fold = /<details [^>]*id="why-markdown-git">[^]*?<\/details>/u.exec(html)?.[0] ?? '';
  assert.deepEqual(
    [...fold.matchAll(/<h4>([^<]+)<\/h4>/gu)].map(([, title]) => title),
    [
      'Работа ИИ-агентов',
      'Согласование и ответственность',
      'Изменения и история',
      'Связь «требование → код → тест»',
      'Проверки в CI',
      'Цена выбора',
    ],
  );
  const text = withoutTags(fold).replace(/\s+/gu, ' ');
  assert.equal(text.match(/Confluence и цепочка согласования\./gu)?.length, 6);
  assert.equal(text.match(/Markdown, Git и GitLab\./gu)?.length, 6);
  assert.match(
    text,
    /Требования в Markdown и OpenSpec читают программы.*Работа ИИ-агентов/u,
    'the reason stands before the topics',
  );
  assert.match(
    text,
    /В бесплатной редакции GitLab \(CE\) одобрения необязательны и не мешают слиянию/u,
  );
  assert.equal(fold.match(/href="https:/gu)?.length, 5, 'the sources stay');
  assert.match(fold, /href="d1-delivery\.html"/u);
  const map = await readPageSource('docs/pages/sdlc-development/guides/index.html');
  assert.doesNotMatch(map, /Работа ИИ-агентов/u, 'the map does not repeat the comparison');
});
