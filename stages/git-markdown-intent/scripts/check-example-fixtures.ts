// Shared synthetic lesson input for the example checker tests.
import { readFileSync } from "node:fs";

import { parseExample } from "./check-example.ts";

export const PILOT_001 = "PILOT-001";

export const raw = JSON.parse(
  readFileSync(new URL("example.json", import.meta.url), "utf8"),
) as Record<string, unknown>;
export const example = parseExample(raw);
export const START = [
  "# Выгрузка отфильтрованных строк в CSV",
  "",
  "## Проблема",
  "В CSV попадают все строки отчета.",
  "",
  "## Границы",
  "- Меняется только выгрузка в продукте A.",
  "- Пустой результат: кнопка выгрузки неактивна",
  "",
  "## Задача",
  PILOT_001,
  "",
];
export const README = `Черновой пункт «${example.draft}». Итог: "${example.item}".\n`;
export const withItem = (
  text: string[],
  item: string,
  after = "- Пустой результат: кнопка выгрузки неактивна",
): string[] => text.flatMap((line) => (line === after ? [line, `- ${item}`] : [line]));
export const DRAFT = withItem(START, example.draft);
export const DONE = withItem(START, example.item);
export const problems = (results: { name: string; problem?: string }[]): string =>
  results
    .flatMap(({ name, problem }) => (problem === undefined ? [] : [`${name}: ${problem}`]))
    .join("\n");
