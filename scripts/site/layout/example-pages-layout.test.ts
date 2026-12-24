import '../../i18n/edition/russian.ts';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderExamplePage } from '../pages/examples/example-pages.ts';

await test('every table gets a keyboard-accessible scroll region named for its section', () => {
  const markdown =
    '# Пример\n\n## План изменений\n\n| ID | Роль |\n|---|---|\n| change-1 | Команда |';
  const plan = renderExamplePage(markdown, 'examples/intent-plan/intent-template.md', '../../');
  assert.match(
    plan,
    /<h2>План изменений<\/h2>\s*<div class="meta-table-wrap"><p class="meta-table-hint" aria-hidden="true"><\/p><div class="meta-table-scroll intent-plan-table-scroll" role="region" aria-label="План изменений: прокрутка по горизонтали" tabindex="0">\s*<table>[\s\S]*?<\/table>\s*<\/div><\/div>/u,
  );
  const other = renderExamplePage(
    markdown,
    'examples/credit-calculator-intents/intent-template.md',
    '../../',
  );
  assert.match(
    other,
    /<h2>План изменений<\/h2>\s*<div class="meta-table-wrap"><p class="meta-table-hint" aria-hidden="true"><\/p><div class="meta-table-scroll" role="region" aria-label="План изменений: прокрутка по горизонтали" tabindex="0">\s*<table>[\s\S]*?<\/table>\s*<\/div><\/div>/u,
  );
});
