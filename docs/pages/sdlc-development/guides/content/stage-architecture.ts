import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../course-names.json' with { type: 'json' };

const designExample = `# Design: limit-credit-amount

## Context
Learning constraint: access to the bank system is closed; the calculator service gives the page the limits. The formula and local calculation stay in the browser. Requirement: intent-2-credit-limit.md; change: proposal.md.

## Goals / Non-Goals
Goals: check the amount against the limits 10 000–100 000 000 ₽ inclusive received from the service; outside the range an error and “—”; the formula does not change.
Non-Goals: changing the formula, storing entered values, and deciding for the product owner what to show when the failure occurs.

## Decisions
Question: where is the amount checked?
Option A. The page checks the amount itself using the received limits: the amount does not leave the browser, the answer is immediate; downside — the page may hold stale limits.
Option B. The service checks the amount against fresh limits: the limits are always new; downsides — the amount goes to the server, and without a connection there is no check.
Criteria and assessment:
- Personal data: A — the amount stays in the browser; B — the amount goes to the server.
- Freshness of limits: A — limits may become stale; B — limits are always new.
- Working offline: A — the check works; B — without a connection there is no check.
- Verifiability: A — checked in the browser without a network; B — a reachable service is required.
Decision: A.

### ADR-001: Check the amount on the page using limits from the service
Status: proposed
Context: the bank system is closed to the page, the calculator service provides the limits; the calculation runs in the browser.
Decision: the page gets the limits from the service and checks the amount itself; the formula stays in the browser.
Consequences: pros — the amount does not leave the browser, the answer is immediate; cons — limits may become stale, and the check must be maintained.

## Risks / Trade-offs
- [Cost of the chosen option: stale limits on the page] → refresh the limits by an agreed rule and check the scenario where the limit changes.
- [The limits service is unavailable] → show an agreed error after the product owner answers; do not enter limits from code.
Revisit if: the limits start changing faster than the page can refresh them, or a requirement appears to check the amount on the server.

## Migration Plan
1. Connect the page to the limits service. 2. Add the amount check on the page. 3. Check scenarios and rollback.
Check: 10 000 and 100 000 000 ₽ are calculated; 9 999 and 100 000 001 ₽ produce an error and “—”.

## Open Questions
What to show when the bank system fails? The product owner decides; we do not invent behavior.`;

const designTemplate = `# Design: limit-credit-amount

## Context
Learning constraint: access to the bank system is closed; the calculator service gives the page the limits. The formula and local calculation stay in the browser. Requirement: intent-2-credit-limit.md; change: proposal.md.

## Goals / Non-Goals
Goals: <...> Non-Goals: <...>

## Decisions
Question: when does the calculator get new limits?
Option A. On every page open: pros <...>, cons <...>.
Option B. On a schedule while storing the latest values: pros <...>, cons <...>.
Criteria and assessment:
- Freshness of limits: A — <...>; B — <...>.
- Working offline: A — <...>; B — <...>.
- Maintenance complexity: A — <...>; B — <...>.
- Verifiability: A — <...>; B — <...>.
Decision: <A or B>.

### ADR-001: <decision title>
Status: proposed
Context: <driving forces and constraints in plain words>
Decision: <what we choose and do>
Consequences: pros — <...>; cons — <...>.

## Risks / Trade-offs
- [Cost of the chosen option: <...>] → <what we do>
- [<external risk>] → <what we do>
Revisit if: <requirements or constraints change>

## Migration Plan
1. <step>
Check: 10 000 and 100 000 000 ₽ are calculated; 9 999 and 100 000 001 ₽ produce an error and “—”.

## Open Questions
What to show when the bank system fails? The product owner decides; we do not invent behavior.`;

export const stage: LearnerGuide = {
  title: courseNames.guides.architecture.title,
  summary:
    'You will record one architectural decision for limit-credit-amount in OpenSpec design.md in ADR format (a short decision record).',
  learning: [
    'Compare two options by the same criteria.',
    'Record the decision with a condition to revisit it.',
  ],
  application:
    'In a task of your own with two workable ways, record both, compare them by criteria, and name when to revisit the choice.',
  output:
    'File openspec/changes/limit-credit-amount/design.md: one architectural decision about when the calculator receives new limits — two options, criterion assessment, ADR, consequences, check, and revisit conditions; status “proposed” until the architect approves it.',
  check: [
    {
      id: 'two-options-assessed',
      text: 'Does design.md have two real options and a short assessment of A and B for each criterion?',
    },
    {
      id: 'design-check-boundaries',
      text: 'Does design.md record a check: 10 000 and 100 000 000 ₽ are calculated, 9 999 and 100 000 001 ₽ produce an error and “—”; the formula and local calculation do not change?',
    },
    {
      id: 'adr-complete',
      text: 'Does the ADR have a heading “ADR-001: …”, a status, context in plain words, a decision, and consequences — both good and bad? Do the risks name the cost of the chosen option?',
    },
    {
      id: 'adr-links-revisit',
      text: 'Are the status, links to the requirement and change, and the revisit condition “Revisit if” stated?',
    },
    {
      id: 'design-sections-kept',
      text: 'Does it keep the OpenSpec design.md sections: context, goals / non-goals, decisions, risks and trade-offs, migration plan, open questions?',
    },
  ],
  checkAnswer:
    '<p><strong>Worked answer.</strong> The task has two options. <strong>A — on every page open:</strong> the limits are requested on opening, they are fresh while the service is available; without a connection there are no new limits.</p><p> <strong>B — on a schedule while storing the latest values:</strong> the page uses the stored limits and works offline, but the limits may become stale between updates. Storage and an update job are needed.</p><p>A is better when there is a connection and fresh limits matter; B is better when working offline is needed and a delay is acceptable. The product owner decides the behavior on failure — it remains an open question.</p>',
  tools: ['VS Code', 'Git', 'OpenSpec CLI', 'Markdown'],
  roles: [
    'The architect reviews the decision and approves the ADR; the product owner confirms the meaning of the requirements; the model prepares a draft on request.',
  ],
  corporate: 'Keep design.md in the OpenSpec change folder in Git next to the requirements.',
  workaround:
    'If the bank system does not provide the limits yet, record an open question and do not substitute invented values.',
  steps: [
    {
      title: 'One decision in design.md',
      why: 'The limits now come from the bank system. One developer checks the amount on the page, another expects the server to. A record with two options settles this before code.',
      actionHeadings: { 1: 'Your task' },
      exampleBeforeTask: true,
      links: [
        ['ADR: Nygard template (adr.github.io)', 'https://adr.github.io/adr-templates/'],
        [
          'OpenSpec: spec-driven schema and design.md',
          'https://openspec.dev/docs/schemas/spec-driven',
        ],
      ],
      actions: [
        'Open your draft <code>openspec/changes/limit-credit-amount/design.md</code>, created in course step 5, and compare it with the template in the “Template · design.md” block: add what is missing and keep what is already written. If the file does not exist, create it from the template. Do not change the other change files or the code. Facts and requirements are in <a href="examples/credit-calculator-intents/intent-2-credit-limit.html">the intent “Amount limit from the bank system”</a> (<a href="examples/credit-calculator-intents/intent-2-credit-limit.md" download>Download .md</a>). In the terminal:<pre><code>npm exec openspec -- instructions design --change limit-credit-amount</code></pre>The command shows the OpenSpec sections but does not create the file and does not add the ADR block: this lesson adds it.',
        'Decide yourself when the calculator gets new limits. The diagram and the example show a different decision: where the amount is checked; do not copy it into your file. Compare the two options from the template — on every page open and on a schedule while storing the latest values — by these criteria: freshness of limits, working offline, maintenance complexity, verifiability. Choose an option and record the decision, consequences, and check in <code>design.md</code>. On your request, the model (AI) prepares only a draft from your facts and template: it does not choose an option for you, invent requirements, or change files without your command.',
        'Check the file with the self-check on this page. The author sets the status “proposed”; the architect approves the ADR, and the product owner confirms that the decision does not change the meaning of the requirements. Do not change the requirements, formula, or code in this lesson.',
        "Save the changed <code>design.md</code> with a commit and take it through a merge request (Merge Request, MR) with the architect's comment. The development workshop needs the accepted version of the requirements — the new <code>PLANNING_SHA</code> after this MR.",
      ],
      example: {
        label: 'Example · design.md for limit-credit-amount (practice)',
        i18nPre: 'template',
        content: designExample,
      },
      examples: [
        {
          label: 'Template · design.md (use it to complete your draft)',
          i18nPre: 'template',
          content: designTemplate,
        },
      ],
      result:
        'In <code>openspec/changes/limit-credit-amount/design.md</code> there is one architectural decision; the other files are untouched.',
      trouble:
        'If the file lacks two options, criteria, or a check, add them. If the decision conflicts with the requirements, return to the requirements and agree on a new decision with the architect and product owner.',
      advanced: null,
      figure: {
        html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls in a narrow window"><svg viewBox="0 0 1200 190" role="img" aria-labelledby="arch-fig-t arch-fig-d" data-narrow="steps"><title id="arch-fig-t">From context to decision and check</title><desc id="arch-fig-d">Learning constraint: access to the bank system is closed; the calculator service gives the page the limits. Two options: the page checks the amount itself or the service checks it against fresh limits. Criteria: personal data, freshness of limits, working offline, verifiability. Decision: the page checks the amount itself, status proposed. Check: limits 10 000 and 100 000 000 ₽ inclusive, out of range an error and “—”.</desc><defs><marker id="arch-fig-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="20" y="24" width="208" height="140" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="32" y="54">Context</text><text class="course-figure__small" x="32" y="84">limits from the bank</text><text data-continues class="course-figure__small" x="32" y="106">system; external</text><text data-continues class="course-figure__small" x="32" y="128">dependency</text></g><path d="M228 94H260" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#arch-fig-arrow)"/><g><rect x="262" y="24" width="208" height="140" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="274" y="54">Two options</text><text class="course-figure__small" x="274" y="84">A: check</text><text data-continues class="course-figure__small" x="274" y="106">on the page</text><text class="course-figure__small" x="274" y="128">B: in the service</text></g><path d="M470 94H502" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#arch-fig-arrow)"/><g><rect x="504" y="24" width="208" height="140" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="516" y="54">Criteria</text><text class="course-figure__small" x="516" y="80">personal data,</text><text data-continues class="course-figure__small" x="516" y="102">freshness of limits,</text><text data-continues class="course-figure__small" x="516" y="124">working offline,</text><text data-continues class="course-figure__small" x="516" y="146">verifiability</text></g><path d="M712 94H744" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#arch-fig-arrow)"/><g><rect x="746" y="24" width="208" height="140" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="758" y="54">Decision</text><text class="course-figure__small" x="758" y="84">A: check</text><text data-continues class="course-figure__small" x="758" y="106">on the page</text><text class="course-figure__small" x="758" y="128">status: proposed</text></g><path d="M954 94H986" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#arch-fig-arrow)"/><g><rect x="988" y="24" width="196" height="140" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="1000" y="54">Check</text><text class="course-figure__small" x="1000" y="84">limits 10&nbsp;000 and</text><text data-continues class="course-figure__small" x="1000" y="106">100&nbsp;000&nbsp;000&nbsp;₽;</text><text data-continues class="course-figure__small" x="1000" y="128">outside — error and “—”</text></g></svg></div><figcaption>Example: from context to decision and check, one choice and its consequences.</figcaption></figure>',
      },
      nextUse: { href: 'd1-delivery.html', label: 'Development workshop' },
    },
  ],
};
