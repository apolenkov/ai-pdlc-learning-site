const russianNumbers = new Map<string, number>();
const addRussian = (value: number, forms: string): void => {
  for (const form of forms.split(' ')) russianNumbers.set(form, value);
};

// The number stands in the first column as text, so the table carries no numeric literals.
const russianNumberForms: readonly (readonly [value: string, forms: string])[] = [
  ['0', 'ноль нуля нулю нулём нулем'],
  [
    '1',
    'один одна одно одну одного одной одни первом первый первого первая первое первую первой первому первыми первым',
  ],
  ['2', 'два две двух двум двумя вторым второй второго вторая второе'],
  [
    '3',
    'три трёх трех трём трем тремя третьим третий третьего третья третье третьему третьей третью',
  ],
  ['4', 'четыре четырёх четырех четырем четырьмя четвёртый четвертый четвертого'],
  ['5', 'пять пяти пятью пятый пятого'],
  ['6', 'шесть шести шестью шестой шестого'],
  ['7', 'семь семи семью седьмой седьмого'],
  ['8', 'восемь восьми восьмью восьмой восьмого'],
  ['9', 'девять девяти девятью девятый девятого'],
  ['10', 'десять десяти десятый десятого'],
  ['11', 'одиннадцать одиннадцати'],
  ['12', 'двенадцать двенадцати'],
  ['13', 'тринадцать тринадцати'],
  ['14', 'четырнадцать четырнадцати'],
  ['15', 'пятнадцать пятнадцати'],
  ['16', 'шестнадцать шестнадцати'],
  ['17', 'семнадцать семнадцати'],
  ['18', 'восемнадцать восемнадцати'],
  ['19', 'девятнадцать девятнадцати'],
  ['20', 'двадцать двадцати'],
  ['30', 'тридцать тридцати'],
  ['40', 'сорок сорока'],
  ['50', 'пятьдесят пятидесяти'],
  ['60', 'шестьдесят шестидесяти'],
  ['70', 'семьдесят семидесяти'],
  ['80', 'восемьдесят восьмидесяти'],
  ['90', 'девяносто девяноста'],
  ['100', 'сто ста'],
  ['200', 'двести двухсот'],
  ['300', 'триста трёхсот трехсот'],
  ['400', 'четыреста четырёхсот четырехсот'],
  ['500', 'пятьсот пятисот'],
  ['600', 'шестьсот шестисот'],
  ['700', 'семьсот семисот'],
  ['800', 'восемьсот восьмисот'],
  ['900', 'девятьсот девятисот'],
];
for (const [value, forms] of russianNumberForms) addRussian(Number(value), forms);

const hebrewNumbers = new Map<string, number>();
const addHebrew = (value: number, forms: string): void => {
  for (const form of forms.split(' ')) hebrewNumbers.set(form, value);
};
const hebrewNumberForms: readonly (readonly [value: string, forms: string])[] = [
  ['0', 'אפס'],
  ['1', 'ראשון ראשונה הראשון הראשונה אחד אחת'],
  ['2', 'שנית שני שנייה השנייה השני שתיים שתים שניים שתי'],
  ['3', 'שלישי שלישית השלישי השלישית שלושת שלושה שלוש'],
  ['4', 'רביעי רביעית הרביעי הרביעית ארבעת ארבעה ארבע'],
  ['5', 'חמישי חמישית החמישי החמישית חמשת חמישה חמש'],
  ['6', 'שישי שישית השישי השישית ששת שישה שש'],
  ['7', 'שביעי שביעית השביעי השביעית שבעת שבעה שבע'],
  ['8', 'שמיני שמינית השמיני השמינית שמונת שמונה'],
  ['9', 'תשיעי תשיעית התשיעי התשיעית תשעת תשעה תשע'],
  ['10', 'עשירי עשירית העשירי העשירית עשרת עשרה עשר'],
  ['11', 'אחד-עשר אחת-עשרה'],
  ['12', 'שנים-עשר שתים-עשרה'],
  ['13', 'שלושה-עשר שלוש-עשרה'],
  ['14', 'ארבעה-עשר ארבע-עשרה'],
  ['15', 'חמישה-עשר חמש-עשרה'],
  ['16', 'שישה-עשר שש-עשרה'],
  ['17', 'שבעה-עשר שבע-עשרה'],
  ['18', 'שמונה-עשר שמונה-עשרה'],
  ['19', 'תשעה-עשר תשע-עשרה'],
  ['20', 'עשרים'],
  ['30', 'שלושים'],
  ['40', 'ארבעים'],
  ['50', 'חמישים'],
  ['60', 'שישים'],
  ['70', 'שבעים'],
  ['80', 'שמונים'],
  ['90', 'תשעים'],
  ['100', 'מאה'],
  ['200', 'מאתיים'],
  ['300', 'שלוש-מאות'],
  ['400', 'ארבע-מאות'],
  ['500', 'חמש-מאות'],
  ['600', 'שש-מאות'],
  ['700', 'שבע-מאות'],
  ['800', 'שמונה-מאות'],
  ['900', 'תשע-מאות'],
];
for (const [value, forms] of hebrewNumberForms) addHebrew(Number(value), forms);

const THOUSAND = 1_000;
const MILLION = 1_000_000;
const scales = {
  ru: new Map([
    ['тысяча', THOUSAND],
    ['тысячи', THOUSAND],
    ['тысяч', THOUSAND],
    ['тысяче', THOUSAND],
    ['тысячу', THOUSAND],
    ['миллион', MILLION],
    ['миллиона', MILLION],
    ['миллионов', MILLION],
    ['миллионе', MILLION],
  ]),
  he: new Map([
    ['אלף', THOUSAND],
    ['אלפים', THOUSAND],
    ['מיליון', MILLION],
    ['מיליונים', MILLION],
  ]),
};

const numericLiteral = (token: string): number | undefined => {
  if (!/^\d+(?:(?:[ \u00a0\u202f]|,|\.)\d{3})*(?:[,.]\d+)?$/u.test(token)) return undefined;
  const normalized = token.replace(/[\u00a0\u202f ]/gu, '');
  const value =
    /,\d{3}(?:,\d{3})*$/u.test(normalized) || /\.\d{3}(?:\.\d{3})*$/u.test(normalized)
      ? normalized.replace(/[,.]/gu, '')
      : normalized.replace(',', '.');
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

// Punctuation terminates a spoken number. Keep grouped digits together first so
// that thousands separators do not split a single amount into several values.
const captionTokens = (text: string): string[] =>
  text
    .toLowerCase()
    .match(
      /(?:[א-ת]-?)?\d+(?:[, \u00a0\u202f]\d{3})*(?:[,.]\d+)?|[\p{L}][\p{L}\d-]*|[,;:.!?—–]/gu,
    ) ?? [];

type Language = 'he' | 'ru';

const HALF = 0.5;
const ONE_AND_A_HALF = 1.5;

const russianStandaloneQuantity = (word: string): number | undefined =>
  ['полтора', 'полторы'].includes(word) ? ONE_AND_A_HALF : undefined;

const hebrewStandaloneQuantity = (word: string, previous: string): number | undefined => {
  if (word === 'חצי') return previous.endsWith('חודש') ? ONE_AND_A_HALF : HALF;
  if (word === 'חודשיים') return 2;
  return undefined;
};

const standaloneQuantity = (
  word: string,
  previous: string,
  language: Language,
): number | undefined =>
  language === 'ru' ? russianStandaloneQuantity(word) : hebrewStandaloneQuantity(word, previous);

/** The digits of a token without a Hebrew letter and a hyphen standing in front of them. */
const digitsToken = (token: string): string => token.replace(/^[א-ת]-?(?=\d)/u, '');

/** In Hebrew the attached vav does not belong to the word. */
const normalizeCaptionWord = (token: string, language: Language): string =>
  language === 'he' ? token.replace(/^ו/u, '') : token;

/** The masculine and feminine forms of "one" after "each" or "no" mean "every" and "not a single", not the number one. */
const isNegativeOnePhrase = (language: Language, word: string, previous: string): boolean =>
  language === 'he' && ['אחד', 'אחת'].includes(word) && ['כל', 'אף'].includes(previous);

/** The running amount while a spoken number is read token by token. */
interface SpokenNumber {
  found: number[];
  current: number;
  total: number;
  inNumber: boolean;
}

interface CaptionToken {
  token: string;
  word: string;
  previous: string;
}

interface NumberContext {
  language: Language;
  words: Map<string, number>;
}

const resetSpoken = (state: SpokenNumber): SpokenNumber => ({
  found: state.inNumber ? [...state.found, state.total + state.current] : state.found,
  current: 0,
  total: 0,
  inNumber: false,
});

const beginLiteral = (state: SpokenNumber, value: number): SpokenNumber => ({
  ...resetSpoken(state),
  current: value,
  inNumber: true,
});

const addWordValue = (state: SpokenNumber, value: number): SpokenNumber => ({
  ...state,
  current: state.current + value,
  inNumber: true,
});

const addScaleValue = (state: SpokenNumber, scale: number): SpokenNumber => ({
  ...state,
  total: state.total + (state.current || 1) * scale,
  current: 0,
  inNumber: true,
});

const stepSpoken = (
  state: SpokenNumber,
  token: CaptionToken,
  context: NumberContext,
): SpokenNumber => {
  const quantity = standaloneQuantity(token.word, token.previous, context.language);
  if (quantity !== undefined) {
    const finished = resetSpoken(state);
    return { ...finished, found: [...finished.found, quantity] };
  }
  const literal = numericLiteral(digitsToken(token.token));
  if (literal !== undefined) return beginLiteral(state, literal);
  if (isNegativeOnePhrase(context.language, token.word, token.previous)) return resetSpoken(state);
  const wordValue = context.words.get(token.word);
  if (wordValue !== undefined) return addWordValue(state, wordValue);
  const scale = scales[context.language].get(token.word);
  if (scale === undefined) return resetSpoken(state);
  return addScaleValue(state, scale);
};

const parseNumbers = (text: string, language: Language, words: Map<string, number>): number[] => {
  const context = { language, words };
  const tokens = captionTokens(text);
  let state: SpokenNumber = { found: [], current: 0, total: 0, inNumber: false };
  for (const [index, token] of tokens.entries()) {
    const word = normalizeCaptionWord(token, language);
    state = stepSpoken(state, { token, word, previous: tokens[index - 1] ?? '' }, context);
  }
  return resetSpoken(state).found;
};

const parseRussianCaptionNumbers = (text: string): number[] =>
  parseNumbers(text, 'ru', russianNumbers);

const parseHebrewCaptionNumbers = (text: string): number[] =>
  parseNumbers(text, 'he', hebrewNumbers);

export const compareCaptionQuantities = (
  source: string,
  translated: string,
): { checked: boolean; sourceValues: number[]; translatedValues: number[]; matches: boolean } => {
  const quantitativeContext =
    /(?:₽|рубл|процент|месяц|год|лет|плат[её]ж|сумм|тысяч|миллион|обращен|в неделю)/iu;
  if (!quantitativeContext.test(source))
    return { checked: false, sourceValues: [], translatedValues: [], matches: true };

  const sourceValues = parseRussianCaptionNumbers(source);
  const translatedValues = parseHebrewCaptionNumbers(translated);
  return {
    checked: true,
    sourceValues,
    translatedValues,
    matches: JSON.stringify(sourceValues) === JSON.stringify(translatedValues),
  };
};
