import {
  calculateLoan,
  type LoanField,
  type LoanInput,
  type LoanInputErrors,
  type LoanResult,
  validateLoanInput,
} from "./calculator.ts";

const EMPTY_RESULT = "—";
const FIELD_NAMES: readonly LoanField[] = ["principal", "annualRate", "months"];
const CALCULATION_ERROR = "Не удалось рассчитать платёж. Проверьте значения.";

const formatRubles = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

interface FieldElements {
  input: HTMLInputElement;
  error: HTMLElement;
}

type FormFields = Record<LoanField, FieldElements>;

interface CalculatorElements {
  form: HTMLFormElement;
  payment: HTMLElement;
  total: HTMLElement;
  overpayment: HTMLElement;
  errorSummary: HTMLElement;
  fields: FormFields;
}

type CalculationOutcome = { ok: true; result: LoanResult } | { ok: false; message: string };

function requiredElement(root: ParentNode, selector: string): Element {
  const element = root.querySelector(selector);
  if (!element) {
    throw new Error(`Не найден элемент: ${selector}`);
  }
  return element;
}

function fieldElements(root: ParentNode, id: string): FieldElements {
  return {
    input: requiredElement(root, `#${id}`) as HTMLInputElement,
    error: requiredElement(root, `#${id}-error`) as HTMLElement,
  };
}

function collectElements(root: ParentNode): CalculatorElements {
  return {
    form: requiredElement(root, "#loan-form") as HTMLFormElement,
    payment: requiredElement(root, "#monthly-payment") as HTMLElement,
    total: requiredElement(root, "#total-payment") as HTMLElement,
    overpayment: requiredElement(root, "#overpayment") as HTMLElement,
    errorSummary: requiredElement(root, "#error-summary") as HTMLElement,
    fields: {
      principal: fieldElements(root, "principal"),
      annualRate: fieldElements(root, "annual-rate"),
      months: fieldElements(root, "months"),
    },
  };
}

// valueAsNumber is NaN for an empty or non-numeric field, so a cleared rate never becomes 0%.
function readInput(fields: FormFields): LoanInput {
  return {
    principal: fields.principal.input.valueAsNumber,
    annualRate: fields.annualRate.input.valueAsNumber,
    months: fields.months.input.valueAsNumber,
  };
}

function renderFieldError(fields: FormFields, errors: LoanInputErrors, name: LoanField): void {
  const message = errors[name] ?? "";
  const { input, error } = fields[name];
  error.replaceChildren(message);
  input.setAttribute("aria-invalid", String(Boolean(message)));
}

function renderFieldErrors(fields: FormFields, errors: LoanInputErrors): void {
  FIELD_NAMES.forEach((name) => {
    renderFieldError(fields, errors, name);
  });
}

function showError(elements: CalculatorElements, message: string, focusError: boolean): void {
  elements.payment.replaceChildren(EMPTY_RESULT);
  elements.total.replaceChildren(EMPTY_RESULT);
  elements.overpayment.replaceChildren(EMPTY_RESULT);
  elements.errorSummary.removeAttribute("hidden");
  elements.errorSummary.replaceChildren(message);
  if (focusError) {
    elements.errorSummary.focus();
  }
}

function clearError(elements: CalculatorElements): void {
  elements.errorSummary.setAttribute("hidden", "");
  elements.errorSummary.replaceChildren();
}

function showResult(elements: CalculatorElements, result: LoanResult): void {
  elements.payment.replaceChildren(formatRubles.format(result.monthlyPayment));
  elements.total.replaceChildren(formatRubles.format(result.totalPayment));
  elements.overpayment.replaceChildren(formatRubles.format(result.overpayment));
  clearError(elements);
}

function calculateOutcome(input: LoanInput): CalculationOutcome {
  try {
    return { ok: true, result: calculateLoan(input) };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : CALCULATION_ERROR,
    };
  }
}

function render(elements: CalculatorElements, focusError = false): void {
  const input = readInput(elements.fields);
  const errors = validateLoanInput(input);
  renderFieldErrors(elements.fields, errors);

  if (Object.keys(errors).length > 0) {
    showError(elements, "Исправьте отмеченные поля и повторите расчёт.", focusError);
    return;
  }

  const outcome = calculateOutcome(input);
  if (outcome.ok) {
    showResult(elements, outcome.result);
  } else {
    showError(elements, outcome.message, focusError);
  }
}

/** Connects the loan form found in `root` to the calculator and renders the initial result. */
export function mountCalculator(root: ParentNode): void {
  const elements = collectElements(root);
  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    render(elements, true);
  });
  render(elements);
}
