import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it, type TestContext } from "node:test";

import { Window } from "happy-dom";

import { mountCalculator } from "../src/calculator-form.ts";

// The real page markup: renaming a field id or dropping an element fails these tests.
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
const rubles = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});
const RESULT_IDS = ["monthly-payment", "total-payment", "overpayment"];

interface CalculatorInputs {
  principal: HTMLInputElement;
  annualRate: HTMLInputElement;
  months: HTMLInputElement;
}

type InputValues = Partial<Record<keyof CalculatorInputs, string>>;

function byId(document: Document, id: string): HTMLElement {
  const element = document.getElementById(id);
  assert.ok(element, `#${id} is missing in index.html`);
  return element;
}

function readInputs(document: Document): CalculatorInputs {
  return {
    principal: byId(document, "principal") as HTMLInputElement,
    annualRate: byId(document, "annual-rate") as HTMLInputElement,
    months: byId(document, "months") as HTMLInputElement,
  };
}

function applyValues(inputs: CalculatorInputs, values: InputValues): void {
  (Object.entries(values) as [keyof CalculatorInputs, string][]).forEach(([name, value]) => {
    inputs[name].setAttribute("value", value);
  });
}

function submitForm(
  form: HTMLFormElement,
  inputs: CalculatorInputs,
  values: InputValues,
): Promise<boolean> {
  applyValues(inputs, values);
  return new Promise((resolve) => {
    form.addEventListener(
      "submit",
      (event) => {
        resolve(event.defaultPrevented);
      },
      { once: true },
    );
    form.requestSubmit();
  });
}

function openCalculator(t: TestContext) {
  const window = new Window({ settings: { disableJavaScriptFileLoading: true } });
  t.after(() => {
    window.close();
  });
  window.document.write(page);
  const document = window.document as unknown as Document;
  mountCalculator(document);
  const form = byId(document, "loan-form") as HTMLFormElement;
  const inputs = readInputs(document);

  return {
    document,
    inputs,
    errorSummary: byId(document, "error-summary"),
    fieldError: (id: string) => byId(document, id).textContent,
    results: () => RESULT_IDS.map((id) => byId(document, id).textContent),
    submit: (values: InputValues) => submitForm(form, inputs, values),
  };
}

function assertErrorSummaryFocused(calculator: ReturnType<typeof openCalculator>): void {
  assert.equal(calculator.errorSummary.hidden, false);
  // Comparing identity avoids rendering the whole DOM when focus is wrong.
  assert.ok(
    calculator.document.activeElement === calculator.errorSummary,
    "focus must move to the error summary",
  );
}

function assertAccessibleResults(calculator: ReturnType<typeof openCalculator>): void {
  const region = calculator.document.querySelector(".result");

  assert.ok(region, ".result is missing in index.html");
  assert.equal(region.getAttribute("role"), "status");
  assert.equal(region.getAttribute("aria-live"), "polite");
  RESULT_IDS.forEach((id) => {
    assert.ok(
      region.contains(calculator.document.getElementById(id)),
      `#${id} is outside the live region`,
    );
  });
}

await describe("форма калькулятора на странице index.html", () => {
  it("сразу показывает расчёт по примеру спецификации", (t) => {
    const calculator = openCalculator(t);

    assert.deepEqual(
      calculator.results(),
      [41_738, 10_017_120, 7_017_120].map((value) => rubles.format(value)),
    );
    assert.equal(calculator.errorSummary.hidden, true);
  });

  it("пустая ставка даёт ошибку поля, а не расчёт под 0%", async (t) => {
    const calculator = openCalculator(t);
    const prevented = await calculator.submit({ annualRate: "" });

    assert.deepEqual(calculator.results(), ["—", "—", "—"]);
    assert.match(calculator.fieldError("annual-rate-error"), /Ставка должна быть числом/);
    assert.equal(calculator.inputs.annualRate.getAttribute("aria-invalid"), "true");
    assert.equal(calculator.inputs.principal.getAttribute("aria-invalid"), "false");
    assertErrorSummaryFocused(calculator);
    assert.equal(prevented, true);
  });
});

await describe("форма калькулятора на странице index.html", () => {
  it("явно введённый 0% считается без процентов", async (t) => {
    const calculator = openCalculator(t);
    const prevented = await calculator.submit({
      principal: "120000",
      annualRate: "0",
      months: "12",
    });

    assert.deepEqual(
      calculator.results(),
      [10_000, 120_000, 0].map((value) => rubles.format(value)),
    );
    assert.equal(calculator.inputs.annualRate.getAttribute("aria-invalid"), "false");
    assert.equal(prevented, true);
  });

  it("результаты лежат в live-регионе, который объявит их программа чтения с экрана", (t) => {
    const calculator = openCalculator(t);
    assertAccessibleResults(calculator);
  });
});

await describe("форма калькулятора на странице index.html", () => {
  it("недопустимая сумма отклоняется с сообщением у поля", async (t) => {
    const calculator = openCalculator(t);
    await calculator.submit({ principal: "0" });

    assert.deepEqual(calculator.results(), ["—", "—", "—"]);
    assert.match(
      calculator.fieldError("principal-error"),
      /Сумма кредита должна быть числом больше нуля/,
    );
    assert.equal(calculator.inputs.principal.getAttribute("aria-invalid"), "true");
  });

  it("каждое поле связано со своим текстом ошибки, сводка объявляется сразу", (t) => {
    const calculator = openCalculator(t);
    forEachField((name, errorId) => {
      const describedBy = calculator.inputs[name].getAttribute("aria-describedby") ?? "";
      assert.ok(describedBy.split(/\s+/u).includes(errorId), `${name} must reference #${errorId}`);
    });
    assert.equal(calculator.errorSummary.getAttribute("role"), "alert");
  });
});

function forEachField(callback: (name: keyof CalculatorInputs, errorId: string) => void): void {
  (
    [
      ["principal", "principal-error"],
      ["annualRate", "annual-rate-error"],
      ["months", "months-error"],
    ] as const
  ).forEach(([name, errorId]) => {
    callback(name, errorId);
  });
}

await describe("форма калькулятора на странице index.html", () => {
  it("текст ошибки не входит в подпись поля", async (t) => {
    const calculator = openCalculator(t);
    await calculator.submit({ principal: "0", annualRate: "", months: "1.5" });

    forEachField((name, errorId) => {
      assert.ok(calculator.fieldError(errorId), `#${errorId} shows an error`);
      // A label that wraps the error would read it out as part of the field's name.
      const label = calculator.inputs[name].closest("label")?.textContent ?? "";
      const title = {
        principal: "Сумма кредита, ₽",
        annualRate: "Ставка, % годовых",
        months: "Срок, месяцев",
      }[name];
      assert.equal(label.replace(/\s+/gu, " ").trim(), title);
    });
  });

  it("дробный срок отклоняется с сообщением у поля", async (t) => {
    const calculator = openCalculator(t);
    await calculator.submit({ months: "1.5" });

    assert.deepEqual(calculator.results(), ["—", "—", "—"]);
    assert.match(calculator.fieldError("months-error"), /целым числом/);
  });
});

await describe("форма калькулятора на странице index.html", () => {
  it("ошибка очищает все прежние результаты, исправление восстанавливает расчёт", async (t) => {
    const calculator = openCalculator(t);
    await calculator.submit({ principal: String(Number.MAX_VALUE) });

    assert.deepEqual(calculator.results(), ["—", "—", "—"]);
    assert.match(calculator.errorSummary.textContent, /Результат слишком велик/);

    await calculator.submit({ principal: "120000", annualRate: "1e-13", months: "12" });
    assert.deepEqual(
      calculator.results(),
      [10_000, 120_000, 0].map((value) => rubles.format(value)),
    );
    assert.equal(calculator.errorSummary.hidden, true);
    assert.equal(calculator.errorSummary.textContent, "");
  });
});
