import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';
import { lifecycleFigureHtml } from './stage-3-change-figure-lifecycle.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Create the change folder following the instructions',
    actions: [
      'In the same working copy, on your branch, create the change <code>add-reset-and-years-term</code> once. In the terminal:<pre><code>openspec new change add-reset-and-years-term --description &quot;Cumulative specification: form reset and a term in months or years&quot;</code></pre>',
      'Check the status of the change documents. In the terminal:<pre><code>openspec status --change add-reset-and-years-term</code></pre>You will see the state of the documents: whether the change has been created; if it was created partially, continue it without creating it again.',
      'Get the prompt for the proposal. In the terminal:<pre><code>openspec instructions proposal --change add-reset-and-years-term</code></pre>Following the prompt, manually fill in <code>proposal.md</code> in VS Code: link the Intent, the accepted request from step 2 of the course, and the branch <code>course/your_login/stage-2-reset</code>; record the goal and scope without implementation.',
      'Get the prompt for the requirements delta. In the terminal:<pre><code>openspec instructions specs --change add-reset-and-years-term</code></pre>Following the prompt, fill in each delta file yourself in <code>openspec/changes/add-reset-and-years-term/specs/</code>.',
      'Get the prompt for the solution design. In the terminal:<pre><code>openspec instructions design --change add-reset-and-years-term</code></pre>Check the criteria: none of the four is affected, so <code>design.md</code> is not needed in this exercise; record the reason in <code>proposal.md</code>.',
      'Get the prompt for the task plan. In the terminal:<pre><code>openspec instructions tasks --change add-reset-and-years-term</code></pre>Following the prompt, manually fill in <code>tasks.md</code>.',
      'Do not call the model to carry out course step 3. Once the proposal, requirements delta and plan are ready, move on to the content review. Archiving happens after implementation, outside course step 3.',
    ],
    why: 'The commands provide instructions; you write the content. The role of each file and the change lifecycle are covered in <a href="p3-sdd.html#step-02">preparation “SDD and OpenSpec”: step 2</a>. Eight scenarios carry over the accepted baseline from course step 2; the new behavior is the term in years. Panels 4–5 show archiving the change and updating the main specification after implementation: at course step 3, the change remains active.',
    result:
      'In add-reset-and-years-term, proposal.md, the requirements delta and tasks.md were prepared manually; the absence of design.md is justified, and implementation has not started.',
    links: [],
    trouble:
      'If the change was created only partially, keep the existing decisions and continue via <code>status</code> and <code>instructions</code> — the status and hint commands. If the tool blocks tasks.md without design.md, give the status and the hint to the organizer. Do not create a dummy document just to satisfy the format, and do not start implementation.',
    advanced:
      '<details class="beginner-extra"><summary>Exact variant · JSON</summary><div class="beginner-extra__body"><p>Add the flag to the command <code>--json</code>, to see the same answer in machine-readable form: <code>openspec status --change add-reset-and-years-term --json</code>. You still fill in the documents manually.</p></div></details>',
    screenshots: [
      {
        src: 'assets/route-r3-vscode-openspec-change.png',
        previews: [
          {
            src: 'assets/route-r3-vscode-openspec-change-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r3-vscode-openspec-change-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1800,
        alt: "VS Code Explorer with the openspec/changes/add-reset-and-years-term folder expanded: specifications, design.md, proposal.md, tasks.md, traceability table; proposal.md is open in the editor, and the status bar shows the screenshot author's personal branch course/wrk/stage-3-reset-years; yours will show your username instead of wrk.",
        caption:
          "The historical snapshot of the add-reset-and-years-term change shows proposal.md, the requirements delta, design.md, tasks.md and the traceability table on the snapshot author's personal branch course/wrk/stage-3-reset-years. In this exercise, none of the four criteria are affected, so design.md is not needed; the file being in the snapshot does not mean you need to create it.",
      },
    ],
    figure: {
      html: lifecycleFigureHtml,
    },
    nextUse: { href: '#step-05' },
  },
];
