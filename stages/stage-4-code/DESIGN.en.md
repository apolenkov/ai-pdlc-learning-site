# How the development practice service is built

> English translation of [DESIGN.md](DESIGN.md). The Russian text is the source: when the two differ,
> follow the Russian one and fix this file.

The calculator stays one TypeScript/Vite application. `src` holds the code (calculation and form
apart), `test/` holds the runtime tests of the calculation and of the form on the real `index.html`,
and `index.html` is the entry point. The calculation runs in the browser, with no network API and no
persistent storage of the entered values.

```text
personal product-meta Store          Stage 4 service
requirements + Changes + tasks  -->  code + runtime tests + build
              read-only context  -->  .workspace (not a working copy)
```

`openspec/config.yaml` is only a pointer to `sdd-credit-calculator-product-meta`. A local planning
structure is not supported: it would create a second owner of the contract. The R3 history stays in
the Git ancestry and in the source repository at SHA `0e9d67e826acf5f95087be9a5a83ade23421e9b0`, and is
not copied into the current tree.

`check:code` does not depend on a user's Store registry, so it works in a clean CI. `check:store`
separately proves that the ordinary commands run from the service selected the declared Store. No
gate on its own proves the implementation of a future Change; runtime and browser results are tied to
the exact service SHA, planning validation to the exact meta SHA.

The standard `.agents/skills` drive the actions of the tool. They are not a source of requirements and
do not change the write boundary between the two repositories.

## Decisions

**Money in float64, results in whole rubles.** The specification requires the payment to be rounded
to the ruble and knows no kopecks, so the payment, the total and the overpayment are computed in
whole rubles. Float64 holds every whole ruble up to `Number.MAX_SAFE_INTEGER` (about 9·10¹⁵ ₽). If
the payment, the total or the overpayment goes beyond that limit, the code rejects the calculation
with a clear error: such a result can no longer be rounded to the ruble. Decimal arithmetic will be
needed if the specification introduces kopecks or interest by the day.

**Rounding.** The specification requires the payment to be rounded to the ruble and does not define
the total. The code multiplies the rounded payment by the term, so the total differs from the loan
amount by up to half a ruble per month: this is shown in the README and pinned by tests. Totals from
the unrounded payment need a separate change of the specification. The Change `limit-credit-amount`
does not change the formula.

**Input bounds.** The code accepts what the accepted specification allows: an amount above zero, a
rate not below zero, a whole term above zero. Course participants introduce the amount range from
10 000 to 100 000 000 ₽ in the Change `limit-credit-amount`, from the
[credit limit intent](https://github.com/apolenkov/ai-pdlc-learning-stage-4-requirements/blob/main/intents/intent-2-credit-limit.md).
The code does not run ahead of the accepted specification: otherwise there is nothing for a
participant to agree on, and the implementation drifts from the contract.

**The formula.** `expm1` and `log1p` instead of `(1 + r) ** n`. With a rate near zero `1 + r` rounds
to 1, and the textbook formula divides by zero; on a long term the power overflows before the
division. A test shows the first case at a rate of `1e-13` %.

**No framework.** One form, three fields and three results: a framework would add a dependency with
no benefit. Vite builds the page and runs the dev server; the DOM changes only through `textContent`.

**Accessibility.** The error text is tied to the field through `aria-describedby` and `aria-invalid`,
the error summary with `role="alert"` gets the focus, the results sit in `role="status"` with
`aria-live="polite"`. The form tests check the focus and the live region.

**Installation.** The `allowScripts` field in `package.json` sets the npm 11 policy for the install
scripts of dependencies: by default they do not run, only `esbuild` is allowed. `fsevents`, an
optional dependency of Vite and tsx, is forbidden explicitly: the built module is already in the
package. See `npm help install-scripts`.

**Privacy.** The CSP of the built page blocks requests from scripts and form submission
(`connect-src 'none'`, `form-action 'none'`). The CSP does not forbid navigation to other addresses;
`privacy:scan` catches those, and the other violations, earlier, in the code. Details are in
[SECURITY.md](SECURITY.md).

**Home-grown checks.** `privacy:scan` is a short Node script without binary dependencies: `npm ci`
stays the only installation step for `check:code`, and the pre-push hook works without a network. It
catches a forbidden file and a network API in `src/` and `public/` of the teaching template.
gitleaks searches the whole history for secrets and lychee checks local links and anchors: CI runs
both as separate jobs, and `npm run secrets:scan` and `npm run validate:links` run them locally
(the programs themselves are needed). The pre-push hook also runs the secret scan when gitleaks
8.19 or newer is installed. The ban on network requests is enforced by the CSP, the build
test and the test in Chrome.
