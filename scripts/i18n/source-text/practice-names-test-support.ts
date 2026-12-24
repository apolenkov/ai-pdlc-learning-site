/**
 * Names of the exercises that each edition writes in its own language: folders, branches, files,
 * commit messages and requirement codes. The Hebrew edition has the English ones.
 */
const PRACTICE_NAMES: readonly (readonly [RegExp, string])[] = [
  [/(?<!\p{L})с-git/gu, 'with-git'],
  [/без-git/gu, 'without-git'],
  [/черновик\.txt/gu, 'draft.txt'],
  [/другая-граница/gu, 'other-boundary'],
  [/граница-б/gu, 'boundary-b'],
  [/граница-в/gu, 'boundary-c'],
  // This Russian name is also an ordinary word, so only its uses as a folder name are listed.
  [/(?<=папк[иу] |оставьте для |откройте |cd |" )получено/gu, 'received'],
  [/TOKEN=пример/gu, 'TOKEN=example'],
  [/Первая версия intent/gu, 'First version of intent'],
  [/Проверка Pull/gu, 'Pull check'],
  [/ФТ-(?=\d)/gu, 'FR-'],
  [/«АДРЕС»/gu, '«PROJECT URL»'],
  [/(?<!\p{L})имя\.md/gu, 'name.md'],
];

/** A Russian text with the English names, to compare it with a text of another edition. */
export const withEnglishNames = (russian: string): string =>
  PRACTICE_NAMES.reduce((text, [name, english]) => text.replace(name, english), russian);
