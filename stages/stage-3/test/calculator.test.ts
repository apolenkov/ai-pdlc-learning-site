import assert from "node:assert/strict";
import { describe, it } from "node:test";

import * as fc from "fast-check";

import { calculateLoan, type LoanInput } from "../src/calculator.ts";

/** Textbook annuity formula, used only as an oracle on realistic inputs. */
function naivePayment({ principal, annualRate, months }: LoanInput): number {
  const r = annualRate / 100 / 12;
  return r === 0 ? principal / months : (principal * r) / (1 - (1 + r) ** -months);
}

/** Relative error of the oracle: 1 + r drops the low bits of r, so it grows as the rate falls. */
function naivePaymentError({ annualRate }: LoanInput): number {
  const r = annualRate / 100 / 12;
  return 1e-12 + (r === 0 ? 0 : Number.EPSILON / r);
}

const realisticLoan = fc.record({
  principal: fc.integer({ min: 1, max: 1_000_000_000 }),
  // Hundredths of a percent, like the form's rate field.
  annualRate: fc.integer({ min: 0, max: 10_000 }).map((hundredths) => hundredths / 100),
  months: fc.integer({ min: 1, max: 600 }),
});

await describe("calculateLoan: примеры спецификации", () => {
  it("3 000 000 ₽, 16 %, 240 месяцев → 41 738 ₽", () => {
    assert.deepEqual(calculateLoan({ principal: 3_000_000, annualRate: 16, months: 240 }), {
      monthlyPayment: 41_738,
      totalPayment: 10_017_120,
      overpayment: 7_017_120,
    });
  });

  it("при нулевой ставке сумма делится на срок", () => {
    assert.deepEqual(calculateLoan({ principal: 120_000, annualRate: 0, months: 12 }), {
      monthlyPayment: 10_000,
      totalPayment: 120_000,
      overpayment: 0,
    });
  });
});

await describe("calculateLoan: эталоны", () => {
  // Expected payments were computed independently with 60-digit decimal arithmetic
  // (Python decimal, the PMT formula), not with this code.
  const references: [principal: number, annualRate: number, months: number, payment: number][] = [
    [1_000_000, 12, 12, 88_849],
    [500_000, 7.5, 60, 10_019],
    [10_000_000, 9.9, 360, 87_019],
    [250_000, 24.9, 36, 9_927],
    [100_000, 0.01, 120, 834],
    [100_000_000, 30, 1, 102_500_000],
    [5_000_000, 5.25, 180, 40_194],
    [10_000, 99.99, 6, 2_185],
  ];

  references.forEach(([principal, annualRate, months, payment]) => {
    it(`${String(principal)} ₽, ${String(annualRate)} %, ${String(months)} мес. → ${String(payment)} ₽`, () => {
      const result = calculateLoan({ principal, annualRate, months });
      assert.equal(result.monthlyPayment, payment);
      assert.equal(result.totalPayment, payment * months);
      assert.equal(result.overpayment, payment * months - principal);
    });
  });
});

await describe("calculateLoan: свойства", () => {
  it("платёж отличается от точного не больше чем на полрубля", async () => {
    await assert.doesNotReject(async () => {
      await fc.assert(
        fc.property(realisticLoan, (input) => {
          const exact = naivePayment(input);
          const { monthlyPayment } = calculateLoan(input);
          return Math.abs(monthlyPayment - exact) <= 0.5 + exact * naivePaymentError(input);
        }),
        // The oracle is off by 0.003 ₽ here: without its own error in the bound the check fails.
        { examples: [[{ principal: 974_699_914, annualRate: 0.03, months: 1 }]] },
      );
    });
  });

  it("платёж не убывает с ростом ставки", async () => {
    await assert.doesNotReject(async () => {
      await fc.assert(
        fc.property(realisticLoan, fc.integer({ min: 1, max: 1_000 }), (input, extraHundredths) => {
          const higher = { ...input, annualRate: input.annualRate + extraHundredths / 100 };
          return calculateLoan(higher).monthlyPayment >= calculateLoan(input).monthlyPayment;
        }),
      );
    });
  });
});

await describe("calculateLoan: свойства", () => {
  it("результаты — целые рубли, итог равен платежу за весь срок", async () => {
    await assert.doesNotReject(async () => {
      await fc.assert(
        fc.property(realisticLoan, (input) => {
          const result = calculateLoan(input);
          return (
            Object.values(result).every(Number.isSafeInteger) &&
            result.totalPayment === result.monthlyPayment * input.months &&
            result.overpayment === result.totalPayment - input.principal
          );
        }),
      );
    });
  });

  it("округление сдвигает переплату не больше чем на полрубля за месяц", async () => {
    await assert.doesNotReject(async () => {
      await fc.assert(
        fc.property(
          realisticLoan,
          (input) => calculateLoan(input).overpayment >= -input.months / 2,
        ),
      );
    });
  });
});

await describe("calculateLoan: свойства", () => {
  it("любой допустимый ввод даёт целые рубли или понятную ошибку, но не NaN и не Infinity", async () => {
    const anyValidLoan = fc.record({
      principal: fc.double({ min: Number.MIN_VALUE, noNaN: true, noDefaultInfinity: true }),
      annualRate: fc.double({ min: 0, noNaN: true, noDefaultInfinity: true }),
      // The validator takes any whole month count, also above 2^53, where integer arbitraries stop.
      months: fc.oneof(
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.double({ min: 1, noNaN: true, noDefaultInfinity: true }).map(Math.trunc),
      ),
    });
    await assert.doesNotReject(async () => {
      await fc.assert(
        fc.property(anyValidLoan, (input) => {
          try {
            return Object.values(calculateLoan(input)).every(Number.isSafeInteger);
          } catch (error) {
            return error instanceof Error && error.message.includes("Результат слишком велик");
          }
        }),
      );
    });
  });
});

await describe("calculateLoan: числовая устойчивость", () => {
  it("ставка у нуля не превращается в деление на ноль", () => {
    // 1 + 1e-15 / 12 rounds to 1 in float64; the textbook formula would return Infinity here.
    assert.equal(naivePayment({ principal: 120_000, annualRate: 1e-13, months: 12 }), Infinity);
    assert.equal(
      calculateLoan({ principal: 120_000, annualRate: 1e-13, months: 12 }).monthlyPayment,
      10_000,
    );
  });

  it("принимает результат до Number.MAX_SAFE_INTEGER и отклоняет больший (платеж, итог, переплату)", () => {
    const limit = Number.MAX_SAFE_INTEGER;
    assert.equal(calculateLoan({ principal: limit, annualRate: 0, months: 1 }).totalPayment, limit);
    [
      { principal: limit + 1, annualRate: 0, months: 1 },
      { principal: Number.MAX_VALUE, annualRate: 16, months: 240 },
      // The payment rounds to 0 ₽ and the total is 0, so only the overpayment is out of range.
      { principal: 4e16, annualRate: 0, months: 1e17 },
      { principal: 1e20, annualRate: 0, months: 1e21 },
    ].forEach((input) => {
      assert.throws(() => calculateLoan(input), /Результат слишком велик для расчёта до рубля/);
    });
  });

  it("дробная сумма не даёт «−0 ₽» в переплате", () => {
    assert.ok(
      Object.is(calculateLoan({ principal: 0.4, annualRate: 0, months: 1 }).overpayment, 0),
    );
  });
});

await describe("calculateLoan: известное поведение baseline с округлённым платежом", () => {
  // The baseline rounds the payment and multiplies it by the term; the accepted spec does not
  // define the total. Totals from the unrounded payment are a separate change to the spec.
  const cases: [
    principal: number,
    months: number,
    payment: number,
    total: number,
    overpayment: number,
  ][] = [
    [10_001, 2, 5_001, 10_002, 1],
    [100_000, 3, 33_333, 99_999, -1],
    [1_000, 240, 4, 960, -40],
    [1, 12, 0, 0, -1],
  ];

  cases.forEach(([principal, months, payment, total, overpayment]) => {
    it(`${String(principal)} ₽, 0 %, ${String(months)} мес. → платёж ${String(payment)} ₽, итог ${String(total)} ₽`, () => {
      assert.deepEqual(calculateLoan({ principal, annualRate: 0, months }), {
        monthlyPayment: payment,
        totalPayment: total,
        overpayment,
      });
    });
  });
});

await describe("calculateLoan: ошибки ввода", () => {
  it("отклоняет значения вне спецификации", () => {
    assert.throws(() => calculateLoan({ principal: 0, annualRate: 16, months: 12 }), /больше нуля/);
    assert.throws(
      () => calculateLoan({ principal: 100_000, annualRate: -1, months: 12 }),
      /не может быть отрицательной/,
    );
    assert.throws(
      () => calculateLoan({ principal: 100_000, annualRate: 10, months: 1.5 }),
      /целым числом/,
    );
  });
});

await describe("calculateLoan: ошибки ввода", () => {
  [-1, Number.NaN, Number.POSITIVE_INFINITY].forEach((principal) => {
    it(`отклоняет недопустимую сумму ${String(principal)}`, () => {
      assert.throws(() => calculateLoan({ principal, annualRate: 16, months: 12 }), /больше нуля/);
    });
  });
});

await describe("calculateLoan: ошибки ввода", () => {
  [Number.NaN, Number.POSITIVE_INFINITY].forEach((annualRate) => {
    it(`отклоняет нечисловую или бесконечную ставку ${String(annualRate)}`, () => {
      assert.throws(
        () => calculateLoan({ principal: 100_000, annualRate, months: 12 }),
        /не может быть отрицательной/,
      );
    });
  });
});

await describe("calculateLoan: ошибки ввода", () => {
  [0, -1, Number.NaN, Number.POSITIVE_INFINITY].forEach((months) => {
    it(`отклоняет недопустимый срок ${String(months)}`, () => {
      assert.throws(
        () => calculateLoan({ principal: 100_000, annualRate: 16, months }),
        /целым числом/,
      );
    });
  });
});
