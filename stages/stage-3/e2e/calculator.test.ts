import { expect, type Page, test } from "@playwright/test";

// The built page in real Chrome: the CSP meta from the build, the bundled module and the browser's
// own number inputs, which the happy-dom tests in test/ only imitate.
function failOnProblems(page: Page, baseURL: string | undefined): Promise<never> {
  return new Promise((_resolve, reject) => {
    page.on("request", (request) => {
      if (!request.url().startsWith(baseURL ?? "-")) {
        reject(new Error(`unexpected request: ${request.url()}`));
      }
    });
    page.on("console", (message) => {
      if (message.type() === "error") reject(new Error(`console error: ${message.text()}`));
    });
    page.on("pageerror", (error) => {
      reject(error);
    });
  });
}

function calculatorControls(page: Page) {
  return {
    payment: page.locator("#monthly-payment"),
    rate: page.getByLabel("Ставка, % годовых", { exact: true }),
    submit: page.getByRole("button", { name: "Рассчитать платёж" }),
  };
}

async function checkInitialPage(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    "content",
    /connect-src 'none'/u,
  );
  await expect(page.locator("#monthly-payment")).toHaveText(/^41\s738\s₽$/u);
}

async function checkEmptyRate(page: Page): Promise<void> {
  const { payment, rate, submit } = calculatorControls(page);
  // exact: the error text must stay out of the field's accessible name.
  await rate.fill("");
  await submit.click();
  await expect(rate).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#annual-rate-error")).not.toBeEmpty();
  await expect(page.locator("#error-summary")).toBeFocused();
  await expect(payment).toHaveText("—");
}

async function checkZeroRate(page: Page): Promise<void> {
  const { rate, submit } = calculatorControls(page);
  await rate.fill("0");
  await submit.click();
  await expect(page.locator("#monthly-payment")).toHaveText(/^12\s500\s₽$/u);
  await expect(page.locator("#total-payment")).toHaveText(/^3\s000\s000\s₽$/u);
}

async function checkFetchBlocked(page: Page): Promise<void> {
  // The browser itself refuses a request from page scripts: the CSP, not only privacy:scan.
  const outcome = await page.evaluate(() =>
    fetch("/collect").then(
      () => "sent",
      () => "blocked",
    ),
  );
  expect(outcome).toBe("blocked");
}

test("the built page calculates, reports an empty rate and sends nothing", async ({
  page,
  baseURL,
}) => {
  const failures = failOnProblems(page, baseURL);
  void failures.catch(() => undefined);
  await checkInitialPage(page);
  await checkEmptyRate(page);
  await checkZeroRate(page);
  // Check the page before the intentional CSP-blocked fetch logs a console error.
  await Promise.race([failures, Promise.resolve()]);
  await checkFetchBlocked(page);
});
