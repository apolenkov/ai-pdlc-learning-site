import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';
import { courseStepLabel } from '../references.ts';

const publishActions = [
  'In VS Code: read the diff <code>specification.md</code> in Source Control.<br>In the terminal:<pre><code>git diff -- specification.md</code></pre>The error rule and the fifth scenario are visible. Move agreements from Jira into the file before selecting changes.',
  'In VS Code: select <code>specification.md</code> and your own <code>intents/clear-calculation-result.md</code> via <strong>Stage Changes</strong>.<br>In the terminal:<pre><code>git add specification.md intents/clear-calculation-result.md</code></pre>Both files are selected for a single version.',
  'In VS Code: check whitespace in the selected changes <strong>Staged Changes</strong>.<br>In the terminal:<pre><code>git diff --cached --check</code></pre>Empty output means there are no issues; otherwise, fix the lines and select the fixed files again.',
  'In VS Code: open the selected files in <strong>Staged Changes</strong> and reread them.<br>In the terminal:<pre><code>git diff --cached</code></pre>Only the changes that will go into the version are visible, including your own Intent.',
  'In VS Code: click <strong>Commit</strong> with an explanation <code>docs: clarify the result on invalid input</code>.<br>In the terminal:<pre><code>git commit -m &quot;docs: clarify the result on invalid input&quot;</code></pre>One version containing both documents has been created.',
  'In VS Code: click <strong>Publish Branch</strong> (or <strong>… → Push</strong>), selecting your fork, origin. <strong>Sync Changes</strong> do not click it: it also pulls changes.<br>In the terminal:<pre><code>git push -u origin course/your_login/stage-1-error-result</code></pre>Your personal branch is published in your fork; no MR is created yet in course step 1.',
  'In GitLab: open <strong>Code → Branches</strong> of your fork and find <code>course/your_login/stage-1-error-result</code>. Both documents are visible on the branch page.',
  'In VS Code: check for an empty list <strong>Source Control</strong>.<br>In the terminal:<pre><code>git status --short</code></pre>Empty output means there are no unsaved changes.',
];

// The advanced block repeats the actions in its own order: commit steps first, then the SHA
// check, then the "empty Source Control" check, and only then the two push steps.
const COMMIT_ACTIONS_END = 5;
const PUSH_ACTIONS_START = 5;
const PUSH_ACTIONS_END = 7;
const EMPTY_CHECK_INDEX = 7;
const listItems = (actions: readonly string[]): string =>
  actions.map((action) => `<li>${action}</li>`).join('');

export const steps: LearnerStep[] = [
  {
    title: 'Compare with the example, save, and push',
    actions: [
      'Compare your entire <code>specification.md</code> with the reference example below: five sections, the error rule, five scenarios, and an empty list of open questions. If they differ, bring your file in line with the example — then everyone starts course step 2 with the same source Spec. Go through the four signs of a good example: every rule is testable; scenarios name exact numbers; no implementation approach is added; course step 1 contains nothing beyond the first part of the Intent.',
      ...publishActions,
      `In Jira: save one link to your fork’s branch without copying the Spec. Note the repository URL and the branch name: in step ${courseStepLabel('2')} you will continue in the same folder from this state. Git actions are covered in the “Markdown, Git, GitLab” preparation: <a href="p2-git.html#step-04">section “Change the document and compare the history”</a>; <a href="p2-git.html#step-09">section “Commit and push a new edit”</a>.`,
    ],
    why: "The reference example shows the result of the manual pass. Compare your file with it: then in course step 2, the diff will show only the edits from the model's draft.",
    model: {
      prompt:
        'Read specification.md and the current diff in Source Control. Check that invalid input clears the previous result to “—”, the error identifies the field, the four original scenarios remain, and one scenario for an error after a successful calculation has been added. Return findings with the section, reason, and proposed change. Do not edit files or invent test results or human approval.',
      does: 'Maps the accepted edits to the five scenarios and points out contradictions on specific lines.',
      check: [
        "Read the current diff in Source Control, not just the model's reply; clarify unknown decisions first.",
        'Apply only the accepted comments, reread the file and save it in the same course step 1 branch.',
        'If people have already reviewed the file and the diff has changed, show them the current version: the product owner, analyst and tech lead will review it in course step 2 (there is no Merge Request yet in course step 1); the architect joins when specific triggers apply or when there is a disagreement.',
      ],
    },
    gitNote: 'You do not need a Git command to save the link in Jira.',
    result: `Your specification.md matches the course step 1 training sample; your personal branch is published, Source Control is empty, and the link is saved in Jira. This is the input to step ${courseStepLabel('2')}.`,
    links: [],
    trouble:
      '<p>If the Commit button asks for a name and email, set up your work account according to your team\'s rules. If the list of changes in Source Control is empty or Git says <code>nothing to commit</code>, check that the file is saved. Also check <code>git status --short</code> from the “Advanced option” block.</p>If the push is rejected, check your corporate fork URL and the branch name in the VS Code status bar or with <code>git branch --show-current</code>. Do not force-push. If the branch already holds someone else\'s work, choose a new personal name.<details class="beginner-extra beginner-extra--secondary"><summary>If policy prohibits forks</summary><div class="beginner-extra__body"><p>Stop and notify the organizer: without a fork, your course work cannot be published. Do not request write access to the central repository. The access procedure is in <a href="../corporate-resources.html#git">the corporate Git resource</a>.</p></div></details>',
    advanced: `<p>Choose one method for each action, either the UI or the terminal; do not repeat Commit after using the UI. Open a terminal in the root of the same copy on the branch <code>course/your_login/stage-1-error-result</code>.</p><ol>${listItems(publishActions.slice(0, COMMIT_ACTIONS_END))}<li>In VS Code: only if the reviewer asked for the exact version, open the latest commit in Source Control Graph and copy the SHA.<br>In the terminal:<pre><code>git rev-parse HEAD</code></pre>The ID of the latest version must match the SHA in Graph.</li>${listItems(publishActions.slice(EMPTY_CHECK_INDEX, EMPTY_CHECK_INDEX + 1))}${listItems(publishActions.slice(PUSH_ACTIONS_START, PUSH_ACTIONS_END))}</ol>`,
    screenshots: [
      {
        src: 'assets/route-r1-vscode-source-control-diff.png',
        previews: [
          {
            src: 'assets/route-r1-vscode-source-control-diff-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r1-vscode-source-control-diff-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1800,
        alt: 'The Source Control panel in VS Code: the Changes list contains only specification.md; on the right is the diff between versions with the added rule and scenario; the version is not saved yet.',
        caption:
          'The screenshot shows the specification.md diff: the added rule and scenario. In your exercise, also save your own intents/clear-calculation-result.md; select both files if the Intent is not yet in the history. The screenshot illustrates reviewing the diff before saving a version, not the full list of your changes.',
      },
      {
        src: 'assets/route-r1-vscode-publish-branch.png',
        previews: [
          {
            src: 'assets/route-r1-vscode-publish-branch-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r1-vscode-publish-branch-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1800,
        alt: 'The Source Control panel in VS Code after saving a version: the change list is empty and the Publish Branch button is available for the course/demo/stage-1-error-result branch; the button has not been clicked.',
        caption:
          'After the version is saved, Source Control shows the Publish Branch button — it publishes the local branch to your fork on the server. The frame shows the demo branch course/demo/stage-1-error-result; the button has not been clicked, and the screenshot neither performs nor claims a push.',
      },
    ],
    figure: {
      html: '<figure class="course-figure course-figure--wide course-figure--process"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="The diagram scrolls horizontally in a narrow window"><svg viewBox="0 0 1200 150" role="img" aria-labelledby="r1-push-t r1-push-d" data-narrow="steps"><title id="r1-push-t">Personal version → server → Jira link</title><desc id="r1-push-d">The saved version is pushed to your personal fork, and its branch becomes the single link in Jira and the basis for step 2.</desc><defs><marker id="r1-push-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="16" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="36" y="52">On your computer</text><text class="course-figure__small" x="36" y="82">Step 1 version</text><text class="course-figure__small" x="36" y="106">Source Control: no changes</text></g><g><rect x="430" y="20" width="340" height="110" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="450" y="52">In your fork on the server</text><text class="course-figure__small" x="450" y="82">Publish Branch / Push</text><text class="course-figure__small" x="450" y="106">stage-1-error-result</text></g><g><rect x="844" y="20" width="340" height="110" rx="12" fill="#e3f0ea" stroke="#c6c9be" stroke-width="1.5"/><text class="course-figure__title" x="864" y="52">Jira · input to step 2</text><text class="course-figure__small" x="864" y="82">One link to this branch</text><text class="course-figure__small" x="864" y="106">The agreement goes into specification.md</text></g><path d="M356 75H430" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r1-push-arrow)"/><path d="M770 75H844" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#r1-push-arrow)"/></svg></div><figcaption>Check the branch on the server; course step 2 starts from your result in this same folder.</figcaption></figure>',
    },
    example: {
      label: 'Reference example · full specification.md',
      content:
        '# Credit calculator\n\n## Goal and scope\n\nThe user gets an approximate monthly payment from the loan amount, the annual rate and the term. The learning calculation covers the annuity payment, a 0% rate, input validation and rounding to the rouble; fees, insurance, early repayment and the bank’s payment schedule are not included.\n\n## Requirements and scenarios\n\n### RULES\n\nA positive loan amount, a non-negative annual rate and a positive whole term in months are valid. The calculation runs locally; entered values are not stored or sent.\n\nOn invalid input, the previous result is cleared to “—”, and the message names the invalid field.\n\nA negative amount, a negative rate, a non-positive term and non-numeric values are rejected. The result of a valid calculation is rounded to a whole rouble.\n\n### SCENARIOS\n\n| Scenario | Input | Expected result |\n| --- | --- | --- |\n| Regular rate | 3,000,000 ₽; 16%; 240 months | Monthly payment 41,738 ₽ |\n| Zero rate | 120,000 ₽; 0%; 12 months | Monthly payment 10,000 ₽ |\n| Invalid amount | 0 ₽; 16%; 240 months | Amount error, no new calculation runs |\n| Invalid term | 120,000 ₽; 0%; 1.5 months | Error: the term must be a positive whole number of months |\n| Successful calculation → invalid input | First 120,000 ₽; 0%; 12 months, then a term of 1.5 months | First 10,000 ₽, then an error at the term field and “—” instead of a result |\n\n## Design notes\n\nAt 0%, the payment equals the amount divided by the term. At a positive rate, the annuity formula is used. This document defines the behavior of a learning example; the result is not a bank offer.\n\n## Open questions\n\nThere are no open questions in this exercise.\n\n## Ready when\n\nTo complete this step, the document must contain the goal, the scope, valid inputs, scenarios with an expected result and honestly stated open questions. Reviewing the meaning of the document does not prove that the program works. Steps 1–3 prepare the requirements and the planning Change; implementation and automated tests happen only in the separate developer workshop.\n',
    },
    nextUse: { href: 's2-review.html', label: 'Review and agree' },
  },
];
