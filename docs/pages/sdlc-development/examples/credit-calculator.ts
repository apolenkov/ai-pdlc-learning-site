const makeFormatters = (locale: string) => {
  const integerMoney = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const currencyMoney = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  });
  return {
    money: {
      format(value: number) {
        return locale === 'en-US' ? `${integerMoney.format(value)} ₽` : currencyMoney.format(value);
      },
    },
    number: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    rateNumber: new Intl.NumberFormat(locale, { maximumSignificantDigits: 17 }),
    tinyRateNumber: new Intl.NumberFormat(locale, {
      notation: 'scientific',
      maximumSignificantDigits: 17,
    }),
  };
};

// The calculator demo keeps its own numbers readable: percent bounds, the annual-to-monthly
// divisor, and the rate below which the percent is shown in scientific notation.
const PERCENT_FULL = 100;
const MONTHLY_RATE_DIVISOR = 1_200;
const TINY_RATE = 0.000_001;

(() => {
  const form = document.querySelector<HTMLFormElement>('#calculator');
  const output = document.querySelector<HTMLOutputElement>('#payment');
  const context = document.querySelector<HTMLElement>('#payment-context');
  const error = document.querySelector<HTMLElement>('#form-error');
  const principalField = document.querySelector<HTMLInputElement>('#principal');
  const rateField = document.querySelector<HTMLInputElement>('#rate');
  const monthsField = document.querySelector<HTMLInputElement>('#months');
  const summaryPrincipal = document.querySelector<HTMLElement>('#summary-principal');
  const summaryRate = document.querySelector<HTMLElement>('#summary-rate');
  const summaryMonths = document.querySelector<HTMLElement>('#summary-months');

  if (
    !form ||
    !output ||
    !context ||
    !error ||
    !principalField ||
    !rateField ||
    !monthsField ||
    !summaryPrincipal ||
    !summaryRate ||
    !summaryMonths
  ) {
    throw new Error('Credit calculator markup is incomplete');
  }

  const fields = [principalField, rateField, monthsField] as const;
  const { money, number, rateNumber, tinyRateNumber } = makeFormatters(
    document.documentElement?.lang === 'en' ? 'en-US' : 'ru-RU',
  );

  const clearErrors = (): void => {
    fields.forEach((field) => {
      field.removeAttribute('aria-invalid');
    });
    error.textContent = '';
  };
  const fail = (field: HTMLInputElement): void => {
    clearErrors();
    field.setAttribute('aria-invalid', 'true');
    error.textContent = 'Check the values you entered';
    field.focus();
  };

  const rateIsBad = (annualRate: number): boolean =>
    rateField.value.trim() === '' ||
    !Number.isFinite(annualRate) ||
    annualRate < 0 ||
    annualRate > PERCENT_FULL;

  /** The three entered values, or null after the first wrong field was marked and focused. */
  const readLoan = (): { principal: number; annualRate: number; months: number } | null => {
    const principal = Number(principalField.value);
    const annualRate = Number(rateField.value);
    const months = Number(monthsField.value);
    if (!Number.isFinite(principal) || principal <= 0) {
      fail(principalField);
      return null;
    }
    if (rateIsBad(annualRate)) {
      fail(rateField);
      return null;
    }
    if (!Number.isInteger(months) || months < 1) {
      fail(monthsField);
      return null;
    }
    return { principal, annualRate, months };
  };

  /** Annuity payment; a zero rate is the plain division the text promises. */
  const monthlyPayment = (principal: number, monthlyRate: number, months: number): number =>
    monthlyRate === 0
      ? principal / months
      : principal * (monthlyRate / -Math.expm1(-months * Math.log1p(monthlyRate)));

  const showResult = (
    loan: { principal: number; annualRate: number; months: number },
    payment: number,
  ): void => {
    output.textContent = money.format(payment);
    output.removeAttribute('data-state');
    context.textContent =
      loan.annualRate === 0
        ? 'The amount is divided by the number of months with no interest.'
        : 'Calculated using the fixed-payment annuity formula.';
    summaryPrincipal.textContent = money.format(loan.principal);
    const rate = loan.annualRate > 0 && loan.annualRate < TINY_RATE ? tinyRateNumber : rateNumber;
    summaryRate.textContent = `${rate.format(loan.annualRate)}%`;
    summaryMonths.textContent = `${number.format(loan.months)} months`;
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const loan = readLoan();
    if (loan === null) return;
    clearErrors();
    const monthlyRate = loan.annualRate / MONTHLY_RATE_DIVISOR;
    const payment = monthlyPayment(loan.principal, monthlyRate, loan.months);
    if (!Number.isFinite(payment)) {
      fail(principalField);
      return;
    }
    showResult(loan, payment);
  });
})();
