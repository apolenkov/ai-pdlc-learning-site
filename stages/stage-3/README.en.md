# AI PDLC Learning · Step 3: a change in OpenSpec

[Русская версия](README.md) · [CI](.github/workflows/ci.yml) · [Security](SECURITY.md) · [MIT License](LICENSE)

Step 3 of **AI PDLC Learning**, a Russian-language course on spec-driven product
work with AI assistants. The repository holds a small loan calculator and its
OpenSpec baseline. On this step the learner turns a stakeholder request into a
reviewed OpenSpec change; the application code stays untouched, because an
approved plan is not an implementation. The change is implemented later, in
the course's development practicum.

```text
request + answers ──▶ intent ──▶ OpenSpec change ──▶ review in a pull request
                                 (proposal, delta spec, tasks)      │
                                                                    ▼
openspec/specs (baseline) ◀── confirmed by ── src/ + test/    approved plan, code untouched
```

## Quick start

Node 26 (`.nvmrc`) and npm 11.

```bash
npm ci
npm run dev
```

Open the calculator at `http://127.0.0.1:4173`. Stop the server with Ctrl+C or
open a second terminal in the project directory to run the same checks as
CI and the pre-push hook.

```bash
npm run check
```

`npm run check` runs, in order: TypeScript (the app without Node types, the
tooling separately), ESLint and Prettier checks, ls-lint names and folder
structure, dependency layers, unused code, duplicates, unit, DOM, build and
contract tests, the privacy scan, OpenSpec validation of current and archived
changes, and the Vite build. CI has three more jobs: `npm run test:e2e` opens the built page in
Chrome with Playwright, lychee checks local links and anchors
(`npm run validate:links` runs it locally), and gitleaks scans every commit for
secrets (`npm run secrets:scan`). The pre-push hook runs only the secret scan of
these, and only when gitleaks 8.19 or newer is installed.

## Code tour

| Path                                                                                   | What it is                                                                                                                                                         |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`src/calculator.ts`](src/calculator.ts)                                               | Shared with `ai-pdlc-learning-stage-4-code`. Annuity payment built on `expm1` and `log1p`; one set of input rules for the form and the calculation                 |
| [`src/calculator-form.ts`](src/calculator-form.ts)                                     | The form: an empty field is an error, not zero; an error clears the old results and moves focus to the summary                                                     |
| [`test/calculator.test.ts`](test/calculator.test.ts)                                   | Reference payments computed independently and fast-check properties                                                                                                |
| [`test/calculator-form.test.ts`](test/calculator-form.test.ts)                         | Form tests on the real `index.html` in happy-dom: field errors, focus, live region, no page reload                                                                 |
| [`vite.config.ts`](vite.config.ts)                                                     | Content Security Policy of the built page with `connect-src 'none'`                                                                                                |
| [`e2e/calculator.test.ts`](e2e/calculator.test.ts)                                     | Smoke test of the built page in the installed Chrome: a reference payment, an empty-rate error, no request to another origin, and `fetch()` refused by the browser |
| [`scripts/`](scripts)                                                                  | The privacy scan (forbidden files, network and storage APIs), with fixture tests in [`test/scripts.test.ts`](test/scripts.test.ts)                                 |
| [`openspec/specs/credit-calculator/spec.md`](openspec/specs/credit-calculator/spec.md) | The baseline: 3 requirements and 6 scenarios, each confirmed by code and tests                                                                                     |
| [`DESIGN.md`](DESIGN.md)                                                               | How the step works and the design decisions in the code                                                                                                            |

## Design decisions

- **Whole rubles in float64.** The spec rounds the payment to a ruble and has no
  kopecks, so every result is a whole ruble. Float64 holds every whole ruble up
  to `Number.MAX_SAFE_INTEGER`; a larger result is rejected with a clear message.
- **Rounding, kept on purpose.** The payment is rounded to a ruble and the total
  is that payment times the term, so the total differs from the unrounded one by
  up to half a ruble per month, and at 0% the overpayment can go negative: 100 RUB
  for 3 months gives 33 RUB a month, 99 RUB in total and −1 RUB. The accepted spec
  only defines the payment's rounding, and the archived design records the
  choice. Totals from the unrounded payment come from a separate course change,
  `add-payment-summary`: this step's optional AI add-on, with an example on the
  `course/example/stage-3-ai-payment-summary` branch of `ai-pdlc-learning-stage-1`.
  It is not part of this baseline; tests pin today's behaviour, so changing it
  means changing the spec first. The page states the limit next to the calculation
  rule, as the archived design promises.
- **No network by construction.** The built page forbids connections through
  its CSP; the privacy scan catches network and storage APIs earlier, in `src/`.
- **No framework.** One form, three fields and three results; the DOM changes
  only through text nodes (`replaceChildren`).
- **Accessibility.** Errors are tied to fields with `aria-describedby` and
  `aria-invalid`; the error summary gets focus; results sit in a polite live
  region.
- **Install scripts.** `allowScripts` in `package.json` lists the one
  dependency allowed to run install scripts (esbuild); npm 11 reports any other.

## Files for AI assistants

The course teaches working with an AI assistant, so some files address one on
purpose. `AGENTS.md` holds the rules for the learner's assistant on this step;
`.agents/skills/` holds the OpenSpec skills that `openspec update` generates.
`REVIEW.md` sets the review rules the author uses across repositories: the
reviewer is never the author of the change and works in a fresh context, and a
model-authored change is reviewed by a model from a different family. None of these files is product code or a requirement.

## How it was made

The author sets the tasks and the acceptance criteria. AI agents (Claude Code
and Devin) prepared many of the changes; commits record them with
`Co-Authored-By` lines. The rule is that each change is reviewed in a fresh context
before it is merged (see `REVIEW.md`). The pre-push hook scans for secrets
with gitleaks 8.19 or newer when installed and runs `npm run check`; CI repeats
both on manual dispatch (`gh workflow run ci.yml`). The review of the CI and
hardening changes is described in
[pull request #6](https://github.com/apolenkov/ai-pdlc-learning-stage-3/pull/6).
The merge into `main` is the owner's decision.

History before 2026-11-23, when this repository was created, was transferred from the author's earlier private repository.
