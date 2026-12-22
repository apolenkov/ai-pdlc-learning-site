import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import { intentFigure } from './intent-figure.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['i3'].title,
  summary:
    'Input: intent.md after steps 1–2: problem, effect, boundaries, questions. Output: the "Change plan" and "Risks" sections are filled in: the outcome is broken down into independent changes with the identifiers change-1…, each with an outcome, a role, a dependency and a done criterion, and the risks are named, each with a fallback.',
  output:
    'The “Change Plan” and “Risks” sections are filled in. Each change rests on the request or on a confirmed answer, and each line has an identifier. Only dependencies that follow from the meaning are named. Each risk has a fallback, and the impact numbers are marked as training data.',
  check: [
    {
      id: 'standalone-changes',
      text: 'The plan is broken down into standalone changes, each with an outcome, a role, a dependency and a done criterion.',
    },
    {
      id: 'no-calendar-promises',
      text: 'The plan has no calendar commitments. Its lines are product changes, not technical implementation tasks.',
    },
    {
      id: 'change-identifiers',
      text: 'Each line is a future change for the “Requirements Analysis” stage, and the identifiers change-1… are in place.',
    },
    {
      id: 'meaningful-dependencies',
      text: "Only dependencies that follow from the meaning are named. Where there is no link, the order is marked as the owner's decision.",
    },
    { id: 'risk-response-plan', text: 'Each risk has a plan for what to do if it occurs.' },
    {
      id: 'plan-roles',
      text: 'The product owner writes, the analyst helps, and the tech lead comments on whether the plan can be built.',
    },
  ],
  next: 'i4',
  tools: ['Browser', 'Markdown'],
  roles: [
    'The product owner writes, the analyst helps, and the tech lead comments on whether the plan can be built.',
  ],
  corporate:
    'Keep intent.md in Git next to the code: the version history shows who changed the document and when.',
  workaround:
    'If a line rests on a guess instead of an answer, send the question back to the product owner and keep it under “Open Questions”.',
  learning: [
    'Break the result down into standalone changes, each with an outcome, a role, a dependency and a done criterion.',
    'Name a fallback for each risk.',
  ],
  steps: [
    {
      title: 'What a change plan is',
      why: 'A change plan is a list of the standalone changes that make up the result. Each change names the outcome for a person, the role of whoever does the work, a dependency and a done criterion. The plan makes no calendar commitments. It records which changes there are and in what order. These are product changes (what changes for a person), not technical implementation tasks (how to write the code). Each line of the plan will become a separate OpenSpec change at the “Requirements Analysis” stage.',
      actions: [
        'Read the Outcome from <a href="i1-effect.html">step 1 of the “Problem and outcome” course</a> and ask which standalone changes it consists of.',
        'Write each change as one line: change, outcome, role, dependency, done criterion.',
        'Check that the plan has no calendar commitments and no technical implementation tasks.',
      ],
      result:
        'You know what goes into the plan: standalone changes, each with an outcome, a role, a dependency and a done criterion.',
      trouble:
        'If you feel like writing down a date, pass the deadline question to the product owner. The plan holds only the list of changes and their order.',
      advanced: null,
      links: [
        ['Request and answers', 'examples/credit-calculator-intents/request-and-answers.html'],
      ],
      example: {
        label: 'Who does what in course step 3, “Change Plan”',
        content:
          'Writes: product owner\nHelps: analyst (breakdown and verifiability)\nReviews in comments: tech lead (feasibility of the plan)\nApproves: product owner, one approval — in step 4 of the course, “Review and approval”',
      },
      nextUse: { href: '#step-02' },
    },
    {
      title: 'Three calculator changes',
      why: "One intent, “Clear loan calculation result”, splits into three standalone changes: “Input error”, “Form reset” and “Term in years”. They appear in the diagram and in the block below. In meaning they are independent. Their order is the product owner's decision (a condition of the training example).",
      actions: [
        'Read the request and the answers: what happens to the old result, what starting over means, and how years and months relate.',
        'Match the three plan lines to the answers. Each line must rest on the request or on a confirmed answer.',
        "Record only dependencies that follow from the meaning. Where there is no link, put a dash and state that the order is the owner's decision.",
      ],
      result:
        'All three plan lines rest on the request and the answers, and the only dependencies named are ones that follow from the meaning.',
      trouble:
        'If a line rests on a guess instead of an answer, send the question back to the product owner and keep it under “Open Questions”.',
      advanced: null,
      figure: {
        html: intentFigure({
          id: 'i3-fig',
          title: 'Change plan for the training example',
          desc: 'Three standalone calculator changes with the identifiers change-1, change-2 and change-3. The product owner sets their order.',
          caption:
            "Three standalone changes with no technical dependency between them. The order after change-1 is the product owner's decision.",
          arrows: false,
          rows: [
            [
              {
                title: 'change-1 · Input error',
                lines: ['the customer sees which', 'field to fix'],
              },
              {
                title: 'change-2 · Form reset',
                lines: ['the form returns', 'to its initial values'],
              },
              {
                title: 'change-3 · Term in years',
                lines: ['2 years and 24 months', 'give one calculation term'],
              },
            ],
          ],
        }),
      },
      links: [
        ['Request and answers', 'examples/credit-calculator-intents/request-and-answers.html'],
        ['Strong Intent record', 'examples/intent-plan/strong-intent.html'],
      ],
      example: {
        label: 'Change plan for the training example, in brief',
        content:
          'change-1 · Input error · the customer sees that the calculation did not run and understands which field to correct · depends on: none\nchange-2 · Form reset · the form returns to the initial values from the request; no calculation starts by itself · depends on: none; the order after change-1 is the owner’s decision\nchange-3 · Term in years · two years and 24 months give the same calculation term · depends on: none; the order after change-2 is the owner’s decision',
      },
      nextUse: { href: '#step-03' },
    },
    {
      title: 'Risks',
      why: 'A risk can get in the way of the impact. Write down what you will do if it materializes.',
      example: {
        label: 'Risks of the training example (numbers are fictional)',
        i18nPre: 'template',
        content:
          'Risk: customers will not understand the message at an incorrectly filled field.\nFallback: clarify the text with support; the addressee is given in the “Open Questions” section.\n\nRisk: customers will read a term in years differently from a term in months.\nFallback: before the analysis, the product owner confirms the interpretation.\n\nRisk: by March the number of requests will stay above 25 per week.\nFallback: open the “Success Measures” section and check how requests are counted. Today there are 42 per week; by March there should be no more than 25; both numbers are fictional, for the exercise. The data source is the support request log.',
      },
      actions: [
        'List what stands in the way of the impact: unclear wording, different readings of the term, and the number not being confirmed by the deadline.',
        'Add a fallback to each risk: who works out the wording, who confirms the decision, and where the number comes from.',
        'Link the risks to sections: questions to “Open Questions” and the number to “Success Signals”.',
      ],
      result:
        'The “Risks” section names what stands in the way of the impact and gives a fallback for each.',
      trouble: 'If a risk has no fallback, add one or send the question back to the product owner.',
      advanced: null,
      links: [['Strong Intent record', 'examples/intent-plan/strong-intent.html']],
      nextUse: { href: '#step-04' },
    },
    {
      title: 'Fill in the plan and get ready for review',
      why: "Copy the three changes and the risks into your intent.md using the template. Each line has a stable identifier: change-1, change-2 or change-3. The “Requirements Analysis” stage uses it to point to its plan item and to the revision of the approved document. Don't make copies: there is one document, and its history lives in Git.",
      actions: [
        'Fill in the “Change Plan” section: identifier, change, outcome, role, dependency, done criterion.',
        'Fill in the “Risks” section: what stands in the way of the impact, and the fallback.',
        'Check the document against the <a href="#lesson-check">self-check</a>.',
      ],
      result:
        'The “Change Plan” and “Risks” sections are filled in, and the identifiers are in place.',
      trouble:
        "If a plan line isn't big enough to be its own change in analysis, split or merge lines and check again.",
      advanced: null,
      links: [['Intent template', 'examples/intent-plan/intent-template.html']],
      nextUse: { href: 'i4-accept.html', label: 'Review and approval' },
    },
  ],
};
