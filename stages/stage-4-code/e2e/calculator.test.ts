import { type ConsoleMessage, expect, type Page, type Request, test } from "@playwright/test";

// The built page in real Chrome: the CSP meta from the build, the bundled module and the browser's
// own number inputs, which the happy-dom tests in test/ only imitate.
function watchPage(page: Page, baseURL: string | undefined): () => void {
  const onRequest = (request: Request): void => {
    expect(request.url().startsWith(baseURL ?? "-"), request.url()).toBe(true);
  };
  const onConsole = (message: ConsoleMessage): void => {
    expect(message.type(), message.text()).not.toBe("error");
  };
  const onPageError = (error: Error): void => {
    throw error;
  };
  page.on("request", onRequest);
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  return () => {
    page.off("request", onRequest);
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
  };
}

async function checkInitialResult(page: Page): Promise<void> {
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    "content",
    /connect-src 'none'/u,
  );
  const payment = page.locator("#monthly-payment");
  await expect(payment).toHaveText(/^41\s738\s₽$/u);
}

async function checkValidation(page: Page): Promise<void> {
  const payment = page.locator("#monthly-payment");
  // exact: the error text must stay out of the field's accessible name.
  const rate = page.getByLabel("Ставка, % годовых", { exact: true });
  const submit = page.getByRole("button", { name: "Рассчитать платёж" });
  await rate.fill("");
  await submit.click();
  await expect(rate).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#annual-rate-error")).not.toBeEmpty();
  await expect(page.locator("#error-summary")).toBeFocused();
  await expect(payment).toHaveText("—");

  await rate.fill("0");
  await submit.click();
  await expect(payment).toHaveText(/^12\s500\s₽$/u);
  await expect(page.locator("#total-payment")).toHaveText(/^3\s000\s000\s₽$/u);
}

async function checkBlockedFetch(page: Page): Promise<void> {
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
  const stopWatching = watchPage(page, baseURL);
  await page.goto("/");
  await checkInitialResult(page);
  await checkValidation(page);
  stopWatching();
  await checkBlockedFetch(page);
});
