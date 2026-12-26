import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../../course-names.json' with { type: 'json' };
import { comparison } from './stage-0-comparison.ts';

// A long stage name takes two lines of its card.
const TITLE_Y = 52;
const TITLE_LINE = 26;
const CARD_START = 6;
const CARD_STEP = 171;
const CARD_WIDTH = 164;
const CARD_TEXT_INSET = 8;
const lifecycleFigure = courseNames.lifecycleStages
  .map((title, index) => {
    const x = CARD_START + index * CARD_STEP;
    const lines = title
      .replace(' and ', '\nand ')
      .replace('Requirements analysis', 'Analysis of\nrequirements')
      .split('\n');
    return `<g><rect x="${x}" y="18" width="${CARD_WIDTH}" height="96" rx="12" fill="#fffdf8" stroke="#216650"/>${lines.map((line, row) => `<text x="${x + CARD_TEXT_INSET}" y="${TITLE_Y + row * TITLE_LINE}" class="course-figure__title" style="font-size:18px"${row ? ' data-continues' : ''}>${line}</text>`).join('')}</g>${index < courseNames.lifecycleStages.length - 1 ? `<path d="M${x + CARD_WIDTH} 64h7m-3-3 3 3-3 3" stroke="#216650" fill="none"/>` : ''}`;
  })
  .join('');

export const steps: LearnerStep[] = [
  {
    title: 'Why change the process: from request to result',
    why: `Many projects already keep requirements in Confluence and run reviews, and we build on that. But sometimes clarifications are given verbally or in chat, urgent changes bypass the document, and the developer fills in the gaps on their own. The new process: an Intent, testable requirements, peer review, and approval of a specific version in Git; people and the AI model read a single source. The main goal is to prepare the process for working with AI. The approach alone does not prevent forgotten changes: the risk is reduced by the rule “changes only through a Merge Request (MR)” and by reconciling discrepancies with human review. The first changes take longer, then things speed up; we will measure the effect in a pilot run and promise no figures.<br><br>${comparison}<details class="beginner-extra"><summary>If it's “urgent”</summary><div class="beginner-extra__body"><p>An urgent change also goes through a merge request, but a short one. The decision owner records the reason for the urgency, the Intent gets one sentence per section, and scenarios cover only the changed behavior. Mandatory approval still applies before release; the set of reviewers may be reduced only under a pre-approved rule, and authors never approve their own changes.</p><p>Requirements for the changed behavior and for material risks are recorded before release. A production outage follows the incident process; documenting after recovery is allowed only under that process or a pre-approved exception.</p><p>Anything missing is documented right after release in a separate merge request, with approval and a link to the release; everything goes through Git, not around it.</p><p>These are special cases of the general rule. Exceptions are allowed when described: who authorizes them, what gets recorded, how we return to the normal path. See the sections <a href="https://github.com/apolenkov/ai-pdlc-learning-site/blob/main/standards/sdlc-analysis-standard/README.md#исключения-из-правил">“Exceptions to the rules”</a> and <a href="https://github.com/apolenkov/ai-pdlc-learning-site/blob/main/standards/sdlc-analysis-standard/README.md#срочные-изменения">“Urgent changes”</a> of the analysis standard.</p></div></details><details class="beginner-extra"><summary>Where we are heading</summary><div class="beginner-extra__body"><p>The direction is a "factory" (Dark Factory), not the current state: approval is still given by people. More details in <a href="p3-sdd.html#step-06">the “SDD and OpenSpec” preparation, step “Outlook: the factory”</a>.</p></div></details>`,
    figure: {
      html: `<figure class="course-figure course-figure--wide"><svg viewBox="0 0 1200 132" role="img" aria-labelledby="intro-1-title intro-1-desc" data-narrow="steps"><title id="intro-1-title">${courseNames.lifecycleName}: product development lifecycle</title><desc id="intro-1-desc">${courseNames.lifecycleStages.join(' → ')}</desc>${lifecycleFigure}</svg><figcaption>${courseNames.lifecycleName}: the seven stages of the product development lifecycle. This course focuses on requirements analysis.</figcaption></figure>`,
    },
    actions: [
      'Trace the old path of a request: Confluence, Word or Google Docs → chat and email → development. Find where the decision got lost and what that led to: rework and a defect found after development.',
      'Compare this with the new path: Intent → requirements → peer review → acceptance by approval → version in Git. Note which loss each step prevents.',
      `Follow the overall ${courseNames.lifecycleName} cycle: ${courseNames.lifecycleStages.join(' → ')}.`,
      'State the result of the analysis: an agreed version of the requirements with sources and questions for further work.',
    ],
    result:
      'You can explain what was lost in the previous process, what is changing and why. You can also name what goes into and comes out of analysis, and how the requirements are used afterwards.',
    trouble:
      'If it is unclear why the process is changing, take one request and show where the decision got lost: in correspondence, in a document or during a handoff. Name the link that the shared source must keep.',
    advanced: null,
    links: [
      [
        "Anthropic's approach: six stages of the full cycle; in our process, analysis is a separate stage",
        'https://claude.com/resources/articles/the-ai-native-sdlc-playbook',
      ],
      ['Harness levels and Dark Factory', '../harness-levels.html'],
    ],
    nextUse: { href: '#step-02' },
    examples: [
      {
        label: 'Problem → outcome: one clarification',
        content:
          'Problem: the answer “remove the old payment on an error” stayed in an email; the developer received the previous document.\nResult: the analyst updated the rule and the scenario, the reviewers accepted the version, and the next person received a link to it.\nGit keeps the history; people confirm that the rule is correct.',
      },
    ],
  },
];
