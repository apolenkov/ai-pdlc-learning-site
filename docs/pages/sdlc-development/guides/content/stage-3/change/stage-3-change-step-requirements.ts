import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Assemble the cumulative requirements and plan',
    entryMode: {
      a: 'A — with your own step 2 result',
      b: 'B — a separate start from the training sample',
    },
    variantB:
      '<h4>Option B: course sample</h4><p>In the course sample, use the confirmed state of the app and the contents of its README. It has no specification.md migration, and the future form reset and term in years remain in the active change.</p><p>If the existing main spec contains a requirement that is being changed, put its new wording in the modified requirements section <code>MODIFIED Requirements</code>; new requirements go in <code>ADDED Requirements</code>.</p><p>For each future behavior, write a "When / Then" scenario in spec.md, an incomplete task in <code>tasks.md</code> as a line <code>- [ ]</code> and the verification method next to the task. The numbers 8 of 8 and 23 / 12 refer to option A; in option B, count from your own files.</p>',
    actions: [
      `Folder <code>openspec/specs/</code> is empty for now — that is expected: the main product specification will appear once the change is accepted and archived. Transfer the eight scenarios from step 2 and the requirement about the term in years to <code>openspec/changes/add-reset-and-years-term/specs/credit-calculator/spec.md</code> under <code>ADDED Requirements</code> — is the section for new requirements. Edit the file in VS Code. The file in <code>openspec/specs/</code> there is no need to create it manually: it will be assembled by <code>openspec archive</code> from the accepted change.`,
      'Four section headings are allowed in the change file: <code>## ADDED Requirements</code> for new requirements, <code>## MODIFIED Requirements</code> for modified ones, <code>## REMOVED Requirements</code> for removed ones and <code>## RENAMED Requirements</code> for renamed ones. A requirement under a different heading, for example <code>## DEPRECATED Requirements</code>, the check will reject it.',
      'In each scenario, specify the condition <code>GIVEN</code> or action <code>WHEN</code>, then the expected result <code>THEN</code>. For each future behavior, record an incomplete task in <code>tasks.md</code> as a line <code>- [ ]</code> and the verification method next to the task.',
      `The step 2 result has already been accepted. Check that everything was carried over: the change's spec.md has 7 requirements and 23 scenarios (8 from step 2 plus new ones), and tasks.md has 12 incomplete tasks. To see where each step 2 scenario ended up, see <a href="#step-06">links table</a> (file <code>requirements-traceability.md</code>); a file that opens without errors does not mean that everything has been carried over.`,
    ],
    why: 'The cumulative spec keeps the course step 2 requirements and adds a term in years. ADDED Requirements means “added requirements”, SHALL means “must”, GIVEN / WHEN / THEN means “Given / When / Then”. Limit the text of each requirement to 500 characters. The heading and scenarios do not count toward this limit. Move examples into scenarios. In tasks.md, the entry <code>- [ ]</code> means an unfinished task.',
    result:
      'Requirements with “When / Then” scenarios and open tasks with verification methods are recorded in spec.md and tasks.md of the active change. You have counted them again in the files themselves.',
    links: [],
    trouble:
      'If <code>openspec validate --strict</code> reports <code>missing a WHEN/GIVEN step</code>, add to the scenario the action <code>WHEN</code> or condition <code>GIVEN</code>. If <code>missing a THEN step</code> specify the expected result in step <code>THEN</code>. The state of the documents and a passing format check do not prove completeness. If your count differs, reread all requirement delta files and tasks.md; do not add dummy scenarios or completed tasks just to match the number.',
    advanced: null,
    example: {
      label: 'spec.md excerpt · term in months and years',
      content: `## ADDED Requirements

### Requirement: Term in months and years

The calculator SHALL accept a term in months or years when it equals a positive whole number of months. In years mode, the buttons change the term in steps of 0.5 years. If a manually entered value gives a fractional number of months, the calculator rejects it without rounding.

#### Scenario: A quarter of a year

- **WHEN** the user enters 0.25 years
- **THEN** the calculator accepts a term of 3 months

#### Scenario: A tenth of a year

- **WHEN** the user enters 0.1 years
- **THEN** the calculator rejects a term of 1.2 months`,
    },
    examples: [
      {
        label: 'Substantive contents of the full example',
        content:
          '1. Monthly payment — 3 scenarios: regular rate, zero rate, rounding at 0%: 101 ₽ / 2 months → 51 ₽.\n2. Amount and rate validation — 2 scenarios.\n3. Term in months and years — 6 scenarios: errors, conversion (0.5 years = 6 months), equivalence (1.5 years = 18 months), button step of 0.5 years, valid 0.25 years, invalid 0.1 years/1.5 months.\n4. Switching keeps the duration without calculating — 4 scenarios: 240 months ↔ 20 years, after a calculation, 7 months → an approximate term in years with the exact equivalent → exactly 7 months, on an error only the unit changes (the input, the error and “—” stay).\n5. An error clears the result — 3 scenarios: an error in months, an error in years, a correction.\n6. Form reset — 4 scenarios: after success, after an error, repeated, in years. Reset keeps the mode and restores 3,000,000 ₽, 16%, 240 months or 20 years. Errors disappear, the result is “—”, and no calculation runs.\n7. Local processing and no storage — 1 scenario.\n\nTotal: 7 requirements, 23 scenarios; 12 implementation tasks remain open. The code does not change.',
      },
    ],
    screenshots: [
      {
        src: 'assets/route-r3-vscode-cumulative-contract.png',
        previews: [
          {
            src: 'assets/route-r3-vscode-cumulative-contract-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r3-vscode-cumulative-contract-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1800,
        crop: { x: 696, y: 63, width: 942, height: 690 },
        alt: 'spec.md excerpt in VS Code with amount and rate checks. The full screenshot also shows the add-reset-and-years-term change tree and the tasks.md task list open alongside.',
        caption:
          'spec.md excerpt in the add-reset-and-years-term change. Click the screenshot to see the file tree and open tasks in tasks.md. The final 7 requirements, 23 scenarios and 12 tasks are confirmed by a recount of the files; only part of the lists is visible in the frame.',
      },
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 202" role="img" aria-labelledby="r3-contract-t r3-contract-d" data-narrow="steps"><title id="r3-contract-t">From eight scenarios to a cumulative spec</title><desc id="r3-contract-d">The eight step 2 scenarios are mapped to the cumulative step 3 specification and its incomplete tasks.</desc><defs><marker id="r3-contract-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24" y="24" width="336" height="158" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="44" y="56">Step 2 source</text><text class="course-figure__small" x="44" y="86">specification.md</text><text class="course-figure__small" x="44" y="110">Eight scenarios: keep all of them.</text><text class="course-figure__small" x="44" y="134">The main specs are empty for now.</text><text class="course-figure__small" x="44" y="158">Step 2 has already been accepted by people.</text></g><path d="M360 115H432" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-contract-arrow)"/><g><rect x="432" y="24" width="336" height="158" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="452" y="56">Step 3 requirements</text><text class="course-figure__small" x="452" y="86">specs/credit-calculator/spec.md</text><text class="course-figure__small" x="452" y="110">ADDED — added requirements</text><text class="course-figure__small" x="452" y="134">7 requirements · 23 scenarios</text><text class="course-figure__small" x="452" y="158">The term in years has been added.</text></g><path d="M768 115H840" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r3-contract-arrow)"/><g><rect x="840" y="24" width="336" height="158" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="860" y="56">Implementation plan</text><text class="course-figure__small" x="860" y="86">tasks.md — 12 incomplete tasks</text><text class="course-figure__small" x="860" y="110">Each task is linked to a check.</text><text class="course-figure__small" x="860" y="134">Transfer 8/8 — verify against the files.</text><text class="course-figure__small" x="860" y="158">Implementation has not been done yet.</text></g></svg></div><figcaption>The numbers refer to the main route; in the training sample, the contents are checked against its files.</figcaption></figure>',
    },
    nextUse: { href: '#step-06' },
  },
];
