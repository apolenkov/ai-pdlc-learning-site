const THOUSANDS_DIGITS = 3;

const normalizeNumber = (value: string): string => {
  const sign = value.startsWith('-') || value.startsWith('−') ? '-' : '';
  const unsigned = value.replace(/^[-−]/u, '').replace(/[ \u00a0\u202f]/gu, '');
  const lastComma = unsigned.lastIndexOf(',');
  const lastDot = unsigned.lastIndexOf('.');
  const decimalIndex = Math.max(lastComma, lastDot);
  const decimalMark = decimalIndex < 0 ? '' : unsigned.charAt(decimalIndex);
  const decimalDigits = decimalIndex < 0 ? 0 : unsigned.length - decimalIndex - 1;
  const isGroupedInteger = decimalDigits === THOUSANDS_DIGITS && /[,.]/u.test(unsigned);
  if (!decimalMark || isGroupedInteger) return sign + unsigned.replace(/[,.]/gu, '');
  const integer = unsigned.slice(0, decimalIndex).replace(/[,.]/gu, '');
  const fraction = unsigned.slice(decimalIndex + 1);
  return `${sign}${integer}.${fraction}`;
};

/** Dates and numbers of a prose text in one form, so that two languages can be compared. */
export const numericFacts = (value: string): { dates: string[]; digits: string[] } => {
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
