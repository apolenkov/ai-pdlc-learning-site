import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import { intentFigure } from './intent-figure.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['i1'].title,
  summary: 'Input: the original request and the answers to the questions.',
  output:
    "The “Problem”, “Outcome”, and “Success Measures” sections are filled in. The user's problem is clear and has no ready-made solution, the impact is given with a number and a check date, and every number has a recorded measurement method.",
  check: [
    {
      id: 'problem-user-words',
      text: "The problem is written in the user's words and contains no ready-made solution.",
    },
    {
      id: 'outcome-describes-change',
      text: 'The outcome describes what a person will be able to do after the change.',
    },
    {
      id: 'impact-number',
      text: 'The impact is stated as a number: metric, “before” value, target, check date, measurement method, responsible person.',
    },
    {
      id: 'measurement-method-deadline',
      text: 'No unknown number is made up; instead, the measurement method, the responsible person, and the deadline are recorded.',
    },
    {
      id: 'writer-and-approver',
      text: 'It is clear who writes and who approves: the product owner writes, and the analyst helps with questions.',
    },
  ],
  tools: ['Markdown'],
  roles: [
    'The product owner writes and approves intent.md; the analyst helps with questions, boundaries, and verifiability.',
  ],
  corporate:
    'Keep intent.md in Git next to the code: the version history shows who changed the document and when.',
  workaround:
    "If there is no number and no way to get one, don't make one up. Specify the measurement method, the responsible person, and the deadline.",
  learning: [
    "Write down the problem in the user's words, without a ready-made solution.",
    'State the impact as a number: metric, “before” value, target, check date, measurement method, responsible person.',
  ],
  steps: [
    {
      title: 'Problem → goal: an email with a solution and an intent record',
      why: "Problem: a request arrives by email with a ready-made solution (“add a ‘Clear’ button”). It doesn't name the impact, its boundaries are incomplete, and a month later an argument starts: “we didn't ask for this.” Goal: intent.md in Git, with the problem in the user's words, the impact as a number with a check date, and the boundaries. The intent.md file is an intent record: one short document per request. It sits next to the code, and people and the model read it the same way.",
      actions: [
        'Open <a href="../examples/credit-calculator.html">the practice calculator</a>: calculate the payment for 120,000 ₽ at 0% over 12 months, then change the term to 1.5 months. The old payment will stay on the screen, and the message will be generic.',
        'Read the original loan calculator request and the answers to the questions.',
        'In the email, find the ready-made solution, the missing impact, and the incomplete boundaries.',
        "Compare the email with the intent record. The record states the problem in the user's words, gives the impact as a number with a check date, and lists the boundaries separately.",
      ],
      result:
        'You understand the difference: the email asks for a solution, while the intent record captures the problem, the impact, and the boundaries.',
      trouble:
        'If the request is short and names no impact, don\'t invent a number. Write down a question for the product owner. You fill in the “Success Measures” section in <a href="#step-03">item 3 below</a>.',
      advanced: null,
      links: [
        [
          "Anthropic's approach: six stages of the full cycle",
          'https://claude.com/resources/articles/the-ai-native-sdlc-playbook',
        ],
        ['Request and answers', 'examples/credit-calculator-intents/request-and-answers.html'],
        ['Intent template', 'examples/intent-plan/intent-template.html'],
      ],
      nextUse: { href: '#step-02' },
    },
    {
      title: 'Why the owner writes it',
      why: 'The product owner knows the impact and the boundaries, so they write and approve intent.md. In the analysis course, the same role approves the specification, but that is a different decision at a different stage.',
      actions: [
        'Separate help from decisions: the analyst or the agent prepares questions and drafts, and the product owner confirms the meaning.',
      ],
      result:
        'The author of the meaning and the approval order are named: the product owner writes, and the analyst helps.',
      trouble:
        'If someone other than the owner edits the meaning, send the edit back to the product owner. A change in meaning made without them loses the author of the decision.',
      advanced: null,
      links: [],
      example: {
        label: 'Who does what',
        content:
          'Writes: product owner\nHelps: analyst (questions, boundaries, verifiability)\nReviews in comments: tech lead and analyst\nApproves: product owner, one approval',
      },
      nextUse: { href: '#step-03' },
    },
    {
      title: "The problem in the user's words and the impact as a number",
      why: 'A problem without a ready-made solution leaves the choice of approach to the team, and an impact with a number makes the result verifiable. Besides the glossary terms, you need a target (the number we are working toward), a measurement method (where the number comes from), and a responsible person (who checks the number on the check date).',
      actions: [
        "Write down the problem in the user's words: who runs into it, what happens now, and how it gets in the way. Don't include a solution in the problem.",
        'Write down the outcome: what a person will be able to do after the change.',
        'Write down the success signals with measurements: metric, “before” value, target, check date, measurement method, responsible person. If there is no “before” value, record the measurement method, the responsible person, and the deadline. A critical gap becomes a condition for approval or a reason to send the document back to the owner.',
        'Rewrite the request “Add a ‘term in years’ field” yourself. Describe the problem, give a number and a check date for the impact, and state the boundary of the change. Mark the numbers in your answer as practice values.',
      ],
      result:
        'The problem is stated without a solution, the outcome describes what a person can do, and the impact is measurable or has a named measurement method.',
      trouble:
        "If there is no number and no way to get one, don't make one up. Specify the measurement method, the responsible person, and the deadline. A blank with no measurement method remains a gap, and a critical gap blocks approval.",
      advanced: null,
      figure: {
        html: intentFigure({
          id: 'i1-fig',
          title: 'The three opening sections of intent.md',
          desc: "The problem in the user's words, the outcome as something a person can do, and success signals with a number and a check date; the problem contains no ready-made solution.",
          caption:
            'The three sections of course step 1, “Problem and outcome”: a problem without a ready-made solution, the outcome as something a person can do, and success signals with a number.',
          arrows: true,
          rows: [
            [
              { title: 'Problem', lines: ["in the user's words", 'without a ready-made solution'] },
              {
                title: 'Outcome',
                lines: [['what a person will be able to do', 'after the change']],
              },
              {
                title: 'Success Measures',
                lines: [
                  'metric, “before”, target, check date',
                  'measurement method, responsible person',
                ],
              },
            ],
          ],
        }),
      },
      links: [
        ['Request and answers', 'examples/credit-calculator-intents/request-and-answers.html'],
      ],
      example: {
        label: 'Weak → strong: one edit in three lines',
        content:
          'Weak version: we need a “Clear” button\nStrong version: after invalid input, the customer sees the old payment; this causes 42 requests a week (a fictional training value), the target is 25 by March\nBoundary: we do not change the formula; the change plan is worked out in step 3 of the course, “Change plan”',
      },
      nextUse: { href: '#step-04' },
    },
    {
      title: 'Save the opening sections and check yourself',
      why: 'Save the opening sections of intent.md and check them with the <a href="#lesson-check">self-check</a>. The “Observation” stage after release will show whether the impact was achieved; the course does not guarantee the result.',
      actions: [
        'Download the intent.md template from the “Intent template” link and save it as intent.md in your working folder. You will use this file for all four steps.',
        'Save the “Problem”, “Outcome”, and “Success Measures” sections in your intent.md.',
        'Check the record with the <a href="#lesson-check">self-check</a>.',
        'Leave the “Change plan” section for later. You fill it in at <a href="i3-plan.html">course step 3, “Change Plan”</a>; here it stays as just a heading.',
      ],
      result:
        'The opening sections of intent.md are ready and pass the <a href="#lesson-check">self-check</a>. You will return to the change plan at <a href="i3-plan.html">course step 3, “Change Plan”</a>.',
      trouble:
        'If the check finds a ready-made solution in the problem or a number without a measurement method, fix the section and run the check again.',
      advanced: null,
      links: [['Intent template', 'examples/intent-plan/intent-template.html']],
      nextUse: { href: 'i2-bounds.html', label: 'Boundaries and questions' },
    },
  ],
};
