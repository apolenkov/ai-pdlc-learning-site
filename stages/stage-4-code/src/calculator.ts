export interface LoanInput {
  principal: number;
  annualRate: number;
  months: number;
}

export interface LoanResult {
  monthlyPayment: number;
  totalPayment: number;
  overpayment: number;
}

export type LoanField = keyof LoanInput;
export type LoanInputErrors = Partial<Record<LoanField, string>>;

const PERCENT = 100;
const MONTHS_PER_YEAR = 12;

function problem(condition: boolean, message: string): string | undefined {
  return condition ? message : undefined;
}

/** One rule set for the form and the calculator: an empty or non-numeric field arrives as NaN. */
export function validateLoanInput(input: LoanInput): LoanInputErrors {
  const principal = problem(
    !Number.isFinite(input.principal) || input.principal <= 0,
    "Сумма кредита должна быть числом больше нуля.",
  );
  const annualRate = problem(
    !Number.isFinite(input.annualRate) || input.annualRate < 0,
    "Ставка должна быть числом и не может быть отрицательной.",
  );
  const months = problem(
    !Number.isInteger(input.months) || input.months <= 0,
    "Срок должен быть целым числом месяцев больше нуля.",
  );

  return {
    ...(principal === undefined ? {} : { principal }),
    ...(annualRate === undefined ? {} : { annualRate }),
    ...(months === undefined ? {} : { months }),
  };
}

export function calculateLoan(input: LoanInput): LoanResult {
  const [firstError] = Object.values(validateLoanInput(input));
  if (firstError) {
    throw new Error(firstError);
  }

  const monthlyRate = input.annualRate / PERCENT / MONTHS_PER_YEAR;
  // expm1/log1p instead of (1 + r) ** n: for a rate near zero 1 + r rounds to 1 and the naive
  // formula divides by zero, and on long terms the power overflows before the ratio is taken.
  const rawPayment =
    monthlyRate === 0
      ? input.principal / input.months
      : input.principal * (monthlyRate / -Math.expm1(-input.months * Math.log1p(monthlyRate)));

  const monthlyPayment = Math.round(rawPayment);
  const totalPayment = monthlyPayment * input.months;
  const overpayment = wholeRubles(totalPayment - input.principal);
  // Above 2^53 a float64 cannot hold every whole ruble, so the spec's rounding rule cannot hold.
  // The payment and the total can stay small while the overpayment does not (a huge sum over a
  // huge term rounds the payment to 0 ₽ and the overpayment is minus the sum), so each is checked.
  if (![monthlyPayment, totalPayment, overpayment].every(Number.isSafeInteger)) {
    throw new Error(
      "Результат слишком велик для расчёта до рубля. Уменьшите сумму, ставку или срок кредита.",
    );
  }

  return { monthlyPayment, totalPayment, overpayment };
}

/** Rounds to a whole ruble and never returns -0, which would render as "-0 ₽". */
function wholeRubles(value: number): number {
  const rubles = Math.round(value);
  return rubles === 0 ? 0 : rubles;
}
