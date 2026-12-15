import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { it, type TestContext } from "node:test";

import { Window } from "happy-dom";

import { mountCalculator } from "../src/calculator-form.ts";

// The real page markup: renaming a field id or dropping an element fails these tests.
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
const rubles = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

interface Inputs {
  principal: HTMLInputElement;
  annualRate: HTMLInputElement;
  months: HTMLInputElement;
}

type FieldName = keyof Inputs;

interface Calculator {
  document: Document;
  inputs: Inputs;
  errorSummary: HTMLElement;
  fieldError: (id: string) => string | null;
  results: () => (string | null)[];
  submit: (values: Partial<Record<FieldName, string>>) => void;
}

function elementById(document: Document, id: string): HTMLElement {
  const element = document.getElementById(id);
  assert.ok(element, `#${id} is missing in index.html`);
  return element;
}

function submitValues(
  form: HTMLFormElement,
  inputs: Inputs,
  values: Partial<Record<FieldName, string>>,
): void {
  Object.entries(values).forEach(([name, value]) => {
    inputs[name as FieldName].setAttribute("value", value);
  });
  form.requestSubmit();
}

function createCalculator(document: Document): Calculator {
  const form = elementById(document, "loan-form") as HTMLFormElement;
  // Registered after mountCalculator, so it sees whether the app cancelled the page reload.
  form.addEventListener("submit", (event) => {
    assert.equal(event.defaultPrevented, true, "the app must cancel the page reload");
  });
  const inputs: Inputs = {
    principal: elementById(document, "principal") as HTMLInputElement,
    annualRate: elementById(document, "annual-rate") as HTMLInputElement,
    months: elementById(document, "months") as HTMLInputElement,
  };

  return {
    document,
    inputs,
    errorSummary: elementById(document, "error-summary"),
    fieldError: (id) => elementById(document, id).textContent,
    results: () =>
      ["monthly-payment", "total-payment", "overpayment"].map(
        (id) => elementById(document, id).textContent,
      ),
    submit: (values) => {
      submitValues(form, inputs, values);
    },
  };
}

function openCalculator(t: TestContext): Calculator {
  const window = new Window({
    settings: { disableJavaScriptFileLoading: true },
  });
  t.after(() => {
    window.close();
  });
  window.document.write(page);
  const document = window.document as unknown as Document;
  mountCalculator(document);
  return createCalculator(document);
}

it("форма калькулятора: сразу показывает расчёт по примеру спецификации", (t) => {
  const calculator = openCalculator(t);

  assert.deepEqual(
    calculator.results(),
    [41_738, 10_017_120, 7_017_120].map((value) => rubles.format(value)),
  );
  assert.equal(calculator.errorSummary.hidden, true);
});

it("форма калькулятора: пустая ставка даёт ошибку поля, а не расчёт под 0%", (t) => {
  const calculator = openCalculator(t);
  calculator.submit({ annualRate: "" });

  assert.deepEqual(calculator.results(), ["—", "—", "—"]);
  assert.match(calculator.fieldError("annual-rate-error") ?? "", /Ставка должна быть числом/);
  assert.equal(calculator.inputs.annualRate.getAttribute("aria-invalid"), "true");
  assert.equal(calculator.inputs.principal.getAttribute("aria-invalid"), "false");
  assert.equal(calculator.errorSummary.hidden, false);
  // assert.equal would print the whole happy-dom tree on failure; compare identity instead.
  assert.ok(
    calculator.document.activeElement === calculator.errorSummary,
    "focus must move to the error summary",
  );
});

it("форма калькулятора: явно введённый 0% считается без процентов", (t) => {
  const calculator = openCalculator(t);
  calculator.submit({ principal: "120000", annualRate: "0", months: "12" });

  assert.deepEqual(
    calculator.results(),
    [10_000, 120_000, 0].map((value) => rubles.format(value)),
  );
  assert.equal(calculator.inputs.annualRate.getAttribute("aria-invalid"), "false");
});

it("форма калькулятора: результаты лежат в live-регионе", (t) => {
  const calculator = openCalculator(t);
  const region = calculator.document.querySelector(".result");

  assert.ok(region, ".result is missing in index.html");
  assert.equal(region.getAttribute("role"), "status");
  assert.equal(region.getAttribute("aria-live"), "polite");
  ["monthly-payment", "total-payment", "overpayment"].forEach((id) => {
    assert.ok(
      region.contains(calculator.document.getElementById(id)),
      `#${id} is outside the live region`,
    );
  });
});

it("форма калькулятора: недопустимая сумма отклоняется с сообщением у поля", (t) => {
  const calculator = openCalculator(t);
  calculator.submit({ principal: "0" });

  assert.deepEqual(calculator.results(), ["—", "—", "—"]);
  assert.match(
    calculator.fieldError("principal-error") ?? "",
    /Сумма кредита должна быть числом больше нуля/,
  );
  assert.equal(calculator.inputs.principal.getAttribute("aria-invalid"), "true");
});

it("форма калькулятора: каждое поле связано со своим текстом ошибки", (t) => {
  const calculator = openCalculator(t);
  (
    [
      ["principal", "principal-error"],
      ["annualRate", "annual-rate-error"],
      ["months", "months-error"],
    ] as const
  ).forEach(([name, errorId]) => {
    const describedBy = calculator.inputs[name].getAttribute("aria-describedby") ?? "";
    assert.ok(describedBy.split(/\s+/u).includes(errorId), `${name} must reference #${errorId}`);
  });
  assert.equal(calculator.errorSummary.getAttribute("role"), "alert");
});

it("форма калькулятора: текст ошибки не входит в подпись поля", (t) => {
  const calculator = openCalculator(t);
  calculator.submit({ principal: "0", annualRate: "", months: "1.5" });

  (
    [
      ["principal", "principal-error", "Сумма кредита, ₽"],
      ["annualRate", "annual-rate-error", "Ставка, % годовых"],
      ["months", "months-error", "Срок, месяцев"],
    ] as const
  ).forEach(([name, errorId, title]) => {
    assert.ok(calculator.fieldError(errorId), `#${errorId} shows an error`);
    // A label that wraps the error would read it out as part of the field's name.
    const label = calculator.inputs[name].closest("label")?.textContent ?? "";
    assert.equal(label.replace(/\s+/gu, " ").trim(), title);
  });
});

it("форма калькулятора: дробный срок отклоняется с сообщением у поля", (t) => {
  const calculator = openCalculator(t);
  calculator.submit({ months: "1.5" });

  assert.deepEqual(calculator.results(), ["—", "—", "—"]);
  assert.match(calculator.fieldError("months-error") ?? "", /целым числом/);
});

it("форма калькулятора: ошибка очищает результаты, исправление восстанавливает расчёт", (t) => {
  const calculator = openCalculator(t);
  calculator.submit({ principal: String(Number.MAX_VALUE) });

  assert.deepEqual(calculator.results(), ["—", "—", "—"]);
  assert.match(calculator.errorSummary.textContent, /Результат слишком велик/);

  calculator.submit({ principal: "120000", annualRate: "1e-13", months: "12" });
  assert.deepEqual(
    calculator.results(),
    [10_000, 120_000, 0].map((value) => rubles.format(value)),
  );
  assert.equal(calculator.errorSummary.hidden, true);
  assert.equal(calculator.errorSummary.textContent, "");
});
