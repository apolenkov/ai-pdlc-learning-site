// The contract of the exercise: scenario names per step, input format, payment formula, reset values.

import { flat } from "./markdown.ts";
import type { Row } from "./types.ts";

export const SPEC = "specification.md";
const PERCENT = 100;
const MONTHS_PER_YEAR = 12;

/** The scenarios a late starter receives on `main`, in order. */
export const BASELINE_NAMES = [
  "Обычная ставка",
  "Нулевая ставка",
  "Недопустимая сумма",
  "Недопустимый срок",
];
/** Step 1 adds this scenario. */
export const STEP1_NAME = "Успешный расчёт, затем ошибка";
/** Step 2 adds these reset scenarios, each with its own precondition in the input column. */
export const RESET_SCENARIOS: readonly [name: string, precondition: RegExp][] = [
  ["Сброс после успешного расчёта", /рассчитать/i],
  ["Сброс после ошибки", /ошибк/i],
  ["Повторный сброс", /дважды|повторно/i],
];
export const NUMBER_WORDS: Record<number, string> = {
  3: "три",
  4: "четыре",
  5: "пять",
  8: "восемь",
};

/** allow-cyrillic: shows the input format the parser reads.
 * `3 000 000 ₽; 16%; 240 месяцев` → [3000000, 16, 240]; undefined for inputs that are not three plain values.
 * A leading minus (`-` or `−`) is read, so the negative inputs the specification rejects can be checked too.
 */
export function plainInput(
  input: string,
): [amount: number, ratePct: number, months: number] | undefined {
  const match =
    /^([-−]?[\d ]+(?:,\d+)?) ₽; ([-−]?[\d ]+(?:,\d+)?)%; ([-−]?[\d ]+(?:,\d+)?) месяц\p{L}*$/u.exec(
      flat(input),
    );
  if (match === null) return undefined;
  const [, amountText, rateText, monthsText] = match;
  if (amountText === undefined || rateText === undefined || monthsText === undefined)
    return undefined;
  const value = (text: string): number =>
    Number(text.replace(/ /g, "").replace(",", ".").replace("−", "-"));
  return [value(amountText), value(rateText), value(monthsText)];
}

/** allow-cyrillic: quotes the rounding rule of the specification.
 * Monthly annuity payment rounded half up to a rouble, as the specification asks («округляется до целого рубля»);
 * a zero rate divides the amount evenly. Floating point is enough here: the check compares whole roubles.
 */
export function annuityPayment(amount: number, yearlyRatePct: number, months: number): number {
  if (yearlyRatePct === 0) return Math.round(amount / months);
  const r = yearlyRatePct / PERCENT / MONTHS_PER_YEAR;
  return Math.round((amount * r) / (1 - (1 + r) ** -months));
}

type Input = readonly [amount: number, ratePct: number, months: number];

const paymentText = (expected: string): string | undefined =>
  /плат[её]ж ([\d ]+) ₽$/.exec(expected)?.[1];

const isValidInput = (input: Input): boolean => {
  const [amount, rate, months] = input;
  return amount > 0 && rate >= 0 && Number.isInteger(months) && months > 0;
};

const validRowProblems = (row: Row, paid: string | undefined, input: Input): string[] => {
  if (paid === undefined) return [`«${row.name}»: the input is valid, but no payment is expected`];
  const want = annuityPayment(input[0], input[1], input[2]);
  return Number(paid.replace(/ /g, "")) === want
    ? []
    : [`«${row.name}»: ${row.expected}, by the formula ${String(want)} ₽`];
};

const invalidRowProblems = (row: Row, paid: string | undefined): string[] =>
  paid === undefined && /ошибк/i.test(row.expected)
    ? []
    : [`«${row.name}»: the input is invalid, but no error is expected`];

const rowProblems = (row: Row): string[] => {
  const input = plainInput(row.input);
  if (input === undefined) return [];
  const paid = paymentText(row.expected);
  return isValidInput(input) ? validRowProblems(row, paid, input) : invalidRowProblems(row, paid);
};

/**
 * Applies the rules of the specification to rows with plain inputs: a valid input (positive amount,
 * non-negative rate, positive whole months) expects the formula payment, an invalid one expects an error.
 */
export function contractProblems(rows: Row[]): string[] {
  return rows.flatMap(rowProblems);
}

/** Reset values = inputs of the first baseline scenario; the month word is cut to its stem for any case form. */
export function resetValues(rows: Row[]): string[] {
  const first = rows.find((row) => row.name === BASELINE_NAMES[0]);
  if (first === undefined) return [];
  return first.input.split(";").map((part) => flat(part).replace(/месяц\p{L}*$/u, "месяц"));
}
