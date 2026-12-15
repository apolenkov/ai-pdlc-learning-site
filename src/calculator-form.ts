import {
  calculateLoan,
  type LoanField,
  type LoanInput,
  type LoanInputErrors,
  type LoanResult,
  validateLoanInput,
} from "./calculator.ts";

const EMPTY_RESULT = "—";
const VALIDATION_MESSAGE = "Исправьте отмеченные поля и повторите расчёт.";
const FALLBACK_ERROR = "Не удалось рассчитать платёж. Проверьте значения.";

const LOAN_FIELDS: readonly LoanField[] = ["principal", "annualRate", "months"];

const formatRubles = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

interface FieldElements {
  input: HTMLInputElement;
  error: HTMLElement;
}

interface CalculatorElements {
  payment: HTMLElement;
  total: HTMLElement;
  overpayment: HTMLElement;
  errorSummary: HTMLElement;
}

type FormFields = Record<LoanField, FieldElements>;

function requiredElement(root: ParentNode, selector: string): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) {
    throw new Error(`Не найден элемент: ${selector}`);
  }
  return element;
}

function requiredInput(root: ParentNode, selector: string): HTMLInputElement {
  const element = root.querySelector<HTMLInputElement>(selector);
  if (!element) {
    throw new Error(`Не найден элемент: ${selector}`);
  }
  return element;
}

function fieldsOf(root: ParentNode): FormFields {
  return {
    principal: {
      input: requiredInput(root, "#principal"),
      error: requiredElement(root, "#principal-error"),
    },
    annualRate: {
      input: requiredInput(root, "#annual-rate"),
      error: requiredElement(root, "#annual-rate-error"),
    },
    months: {
      input: requiredInput(root, "#months"),
      error: requiredElement(root, "#months-error"),
    },
  };
}

function elementsOf(root: ParentNode): CalculatorElements {
  return {
    payment: requiredElement(root, "#monthly-payment"),
    total: requiredElement(root, "#total-payment"),
    overpayment: requiredElement(root, "#overpayment"),
    errorSummary: requiredElement(root, "#error-summary"),
  };
}

function readInput(fields: FormFields): LoanInput {
  return {
    principal: fields.principal.input.valueAsNumber,
    annualRate: fields.annualRate.input.valueAsNumber,
    months: fields.months.input.valueAsNumber,
  };
}

function renderFieldErrors(fields: FormFields, errors: LoanInputErrors): void {
  LOAN_FIELDS.forEach((name) => {
    const message = errors[name] ?? "";
    fields[name].error.replaceChildren(message);
    fields[name].input.setAttribute("aria-invalid", String(Boolean(message)));
  });
}

function renderError(elements: CalculatorElements, message: string, focusError: boolean): void {
  elements.payment.replaceChildren(EMPTY_RESULT);
  elements.total.replaceChildren(EMPTY_RESULT);
  elements.overpayment.replaceChildren(EMPTY_RESULT);
  elements.errorSummary.replaceChildren(message);
  elements.errorSummary.toggleAttribute("hidden", false);
  if (focusError) {
    elements.errorSummary.focus();
  }
}

function renderResult(elements: CalculatorElements, result: LoanResult): void {
  elements.payment.replaceChildren(formatRubles.format(result.monthlyPayment));
  elements.total.replaceChildren(formatRubles.format(result.totalPayment));
  elements.overpayment.replaceChildren(formatRubles.format(result.overpayment));
  elements.errorSummary.toggleAttribute("hidden", true);
  elements.errorSummary.replaceChildren("");
}

function calculateResult(input: LoanInput): LoanResult | string {
  try {
    return calculateLoan(input);
  } catch (error) {
    return error instanceof Error ? error.message : FALLBACK_ERROR;
  }
}

function render(elements: CalculatorElements, fields: FormFields, focusError = false): void {
  const input = readInput(fields);
  const errors = validateLoanInput(input);
  renderFieldErrors(fields, errors);

  if (Object.keys(errors).length > 0) {
    renderError(elements, VALIDATION_MESSAGE, focusError);
    return;
  }

  const result = calculateResult(input);
  if (typeof result === "string") {
    renderError(elements, result, focusError);
    return;
  }
  renderResult(elements, result);
}

/** Connects the loan form found in `root` to the calculator and renders the initial result. */
export function mountCalculator(root: ParentNode): void {
  const form = requiredElement(root, "#loan-form");
  const elements = elementsOf(root);
  const fields = fieldsOf(root);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    render(elements, fields, true);
  });

  render(elements, fields);
}
