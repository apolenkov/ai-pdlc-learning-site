import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import { intentFigure } from './intent-figure.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['i2'].title,
  summary:
    'Input: the beginning of intent.md with <a href="i1-effect.html">course step 1 “Problem and outcome”</a>: Problem, Outcome, Success Measures.',
  output:
    'In intent.md, the header and the “Boundaries” and “Open questions” sections are filled in. You named the people and systems affected by the change and stated what falls outside its boundaries. Every open question has an addressee, a source, and a deadline.',
  check: [
    {
      id: 'affected-people-parts',
      text: 'The affected people and parts of the product are named, including those whose work changes.',
    },
    {
      id: 'explicit-non-goals',
      text: 'What we are explicitly not changing is recorded: systems, fees, the formula, and adjacent processes.',
    },
    {
      id: 'constraints-named',
      text: 'Constraints are named: rules and limits we account for in advance.',
    },
    {
      id: 'open-question-addressee',
      text: 'Every open question has an addressee, a source, and a deadline; what is unknown stays a question.',
    },
    {
      id: 'structure-vs-meaning',
      text: 'The difference between the checks is clear: the structure check answers “all sections are present,” while a person checks the meaning.',
    },
  ],
  next: 'i3',
  tools: ['Browser', 'Markdown'],
  roles: ['Written by the product owner, with help from the analyst.'],
  corporate:
    'Keep intent.md in Git next to the code: the version history shows who changed the document and when.',
  workaround:
    'If a boundary is unclear, ask the product owner and record the question under “Open questions” instead of making up an answer.',
  learning: [
    'Name the affected people and systems; record what we are explicitly not changing.',
    'Write up each open question with an addressee, a source, and a deadline.',
  ],
  steps: [
    {
      title: 'Who is affected and what we are not changing',
      why: "A boundary is the line that separates the work from what we leave untouched. A constraint is a rule or limit we account for in advance: a law, a system limit, a review deadline. Boundaries and constraints prevent the “we didn't ask for this” argument: everything outside the scope of the work is named explicitly.",
      actions: [
        'Name who and what is affected: customers, support, the loan calculator screen, and other people and systems from the request.',
        'Write down what is explicitly out of scope: the formula, fees, other bank products, and adjacent systems.',
        'Write down the constraints: what we account for in advance and where each constraint comes from.',
      ],
      result:
        'The “Boundaries” section names people, systems, exclusions, and constraints, with their sources.',
      trouble:
        'If a boundary is unclear, ask the product owner and record the question under “Open questions” instead of making up an answer.',
      advanced: null,
      figure: {
        html: intentFigure({
          id: 'i2-fig',
          title: 'What step 2 of the course, “Boundaries and questions,” adds',
          desc: 'At the start of intent.md, add the document header, the boundaries, and the open questions. For each question, name who will answer it, give its source, and set a deadline.',
          caption:
            'Step 2 of the course, “Boundaries and questions,” adds three parts to the beginning of intent.md: boundaries, questions with an addressee, and the header.',
          arrows: true,
          rows: [
            [
              {
                title: 'Start · course step 1',
                lines: ['problem, outcome,', 'success indicators'],
              },
              {
                title: 'Boundaries',
                lines: ['who is affected', 'what we are not changing', 'constraints'],
              },
              { title: 'Questions', lines: ['addressee', 'source', 'deadline'] },
              { title: 'Header', lines: ['initiator', 'decision owner', 'status, source'] },
            ],
          ],
        }),
      },
      links: [
        ['Request and answers', 'examples/credit-calculator-intents/request-and-answers.html'],
      ],
      example: {
        label: 'Boundary of the training example',
        content:
          'Affected: website customers, support, the loan calculator screen\nNot changing: the formula, fees, other bank products\nConstraint: we calculate in the browser and send no data anywhere (source: the request and the initiator’s answers).',
      },
      nextUse: { href: '#step-02' },
    },
    {
      title: 'Open questions with an addressee, a source, and a deadline',
      why: 'An open question is something still unknown that affects the decision. The addressee is the person who knows the answer. The source is where the question came from: a request, a meeting, an email. The deadline is the date by which we expect an answer. Nobody will close a question that has no addressee.',
      actions: [
        'List every question that has no confirmed answer.',
        'Specify the addressee for each question: product owner, support, initiator.',
        'Specify the source of each question and the answer deadline. A critical gap becomes a condition for approval or a reason to return the document to the owner.',
      ],
      result:
        'The “Open questions” section contains questions with an addressee, a source, and a deadline.',
      trouble:
        "If you can't get an answer, don't record an assumption as a decision: keep the question and note what is blocking it from being closed.",
      advanced: null,
      links: [],
      example: {
        label: 'Open question (a fictional example from another product)',
        i18nPre: 'template',
        content:
          'Question: can a book that has a waiting list be renewed?\nAddressee: head of the lending desk at the city library\nSource: a reader’s letter (fictional)\nDeadline: before day 20 of this month',
      },
      nextUse: { href: '#step-03' },
    },
    {
      title: 'Two checks: structure and meaning',
      why: 'The linter checks the structure; a reviewer checks the meaning. Definitions, the check command and reading its output are in <a href="i4-accept.html">course step 4 “Review and approval”</a>.',
      actions: [
        'Compare the completed sections with the intent.md template. Check the measurement fields. Fill in the header in the next section. The linter will check the full structure in <a href="i4-accept.html">step 4 of the course</a>.',
        'Read the document as a reviewer would: is the problem stated without a solution, and are the boundaries and impact verifiable?',
      ],
      result:
        'The difference between the checks is clear: the linter checks structure, and the reviewer checks meaning.',
      trouble:
        'If the structure matches the template but the meaning is weak, only the reviewer will catch the error: revise the problem and the impact.',
      advanced: null,
      links: [],
      nextUse: { href: '#step-04' },
    },
    {
      title: 'Complete the header and get ready for the change plan',
      why: 'The header is the top part of intent.md: who reported the need, who is responsible for the decision, the document status, and the source; the “Assistant (analyst)” field is optional. While work is in progress, the status is “draft.” In <a href="i4-accept.html#step-04">course step 4 “Review and approval”</a> the analyst will record “accepted” in the final commit before final approval; this entry takes effect once the product owner approves this exact revision.',
      actions: [
        'Fill in the header: initiator, decision owner, status, source. Fill in the “Assistant (analyst)” field if an analyst is involved.',
        'Leave the “Change plan” section as a heading with the line “to be filled in at course step 3”: in <a href="i3-plan.html">step 3</a> we will break the outcome down into individual changes.',
        'Check the entire intent.md against the <a href="#lesson-check">self-check</a>.',
      ],
      result:
        'The header is filled in, the sections from steps 1–2 are ready, and the change plan is waiting for <a href="i3-plan.html">step 3</a>.',
      trouble:
        'If the header references an email that has no answers, add the source of the answers: every conclusion rests on the request or a confirmed answer.',
      advanced: null,
      links: [['Strong Intent record', 'examples/intent-plan/strong-intent.html']],
      example: {
        label: 'Header of the strong example',
        content:
          'Initiator: a representative of the credit department\nDecision owner: product owner\nAssistant (analyst): the calculator team’s analyst\nStatus: draft\nSource: the credit department’s request and the initiator’s answers',
      },
      nextUse: { href: 'i3-plan.html', label: 'Change plan' },
    },
  ],
};
