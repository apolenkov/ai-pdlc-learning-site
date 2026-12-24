import type { LearnerStep } from '../../../../../../../scripts/learner-guide-types.ts';
import { figure } from './stage-3-preparation-figure-rules.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Update the rules and prepare OpenSpec',
    entryMode: {
      a: 'A — with your own step 2 result',
      b: 'B — a separate start from the training sample',
    },
    variantB:
      "<h4>Option B: course sample</h4><p>In the course step 3 sample, OpenSpec and the instructions are already set up, so you don't need to edit AGENTS.md or run init. Read <code>AGENTS.md</code> and <code>openspec/config.yaml</code>, then proceed to creating the change folder. In <code>.agents/skills/</code> check the router <code>openspec</code> and three planning skills: <code>openspec-explore</code>, <code>openspec-propose</code>, <code>openspec-update-change</code>. If you use OpenCode on a personal computer, connect it following the corporate instructions.</p>",
    actions: [
      'In VS Code, update <code>AGENTS.md</code>: replace only the item that starts with <code>На шагах 1 и 2</code> with the block below; keep the commands, conventions and other restrictions. The practice repository is in Russian, so its lines stay in Russian. The model reads <code>AGENTS.md</code> on every call, so the file sets the boundaries of the stage: what is and is not allowed right now; in particular, doing the step for the learner is not allowed. Why this file is needed is explained in <a href="p4-metarepository.html#readme-agents">preparation “Metarepository”, section “README.md, AGENTS.md and CONTEXT.md”</a>.',
      'In the same place, add this line to <code>README.md</code> under the title: <code>Текущий этап: шаг 3; переносим восемь сценариев шага 2 в openspec/changes/add-reset-and-years-term; исходник specification.md остаётся до сверки</code>. README is read by both people and the course check: it shows where the requirements currently live. After reconciliation, update the final link in step 6.',
      'In the VS Code integrated terminal, from the project root, run <code>openspec init --tools none --language ru --no-animation .</code>: the command creates the OpenSpec structure; <code>--tools none</code> means “without creating instructions for the model”.',
      'In the VS Code Explorer, check the settings <code>openspec/config.yaml</code> and files <code>openspec/specs/.gitkeep</code> and <code>openspec/changes/archive/.gitkeep</code>. They keep empty folders in Git. Look for the model instructions in <code>.agents/skills/</code>. Do not add logins, cache or personal settings to Git. Then proceed to working with the change.',
    ],
    why: 'The organizer provides the skills for the model. The command <code>openspec init --tools none</code> does not create or modify skills.',
    result:
      'The AGENTS.md rules are aligned with course step 3; the OpenSpec structure is set up in the existing documents repository.',
    links: [],
    trouble:
      'If <code>node</code> or <code>openspec</code> are not found, initialization fails, or a different root folder is open, stop and send the exact error to the organizer. If <code>.agents/skills/</code> contains no OpenSpec skills, tell the organizer which files are visible in the Explorer. Do not create the skills yourself.',
    advanced:
      '<p>In VS Code: open the integrated terminal at the root of the same working copy on the branch <code>course/your_login/stage-3-reset-years</code>. This is an alternative to the main procedure: make the AGENTS.md and README.md edits in the editor, and do not rerun init if it has already been run. Commands by step:</p><ol><li>Check the Node version. In the terminal:<pre><code>node --version</code></pre>You will see the Node version number.</li><li>Check the OpenSpec version. In the terminal:<pre><code>openspec --version</code></pre>You will see the OpenSpec version number.</li><li>In VS Code: check the Source Control list.<br>In the terminal:<pre><code>git status --short</code></pre>After editing, AGENTS.md and README.md are expected; empty output is acceptable only before these edits. Review any unrelated changes with the organizer first.</li><li>Set up OpenSpec in the folder. In the terminal:<pre><code>openspec init --tools none --language ru --no-animation .</code></pre>You will see a message about the OpenSpec setup.</li><li>In VS Code: check Source Control again.<br>In the terminal:<pre><code>git status --short</code></pre>You will see the new OpenSpec files in the list of changes.</li></ol>',
    example: {
      label: 'VS Code integrated terminal · repository root',
      content: 'openspec init --tools none --language ru --no-animation .',
    },
    examples: [
      {
        label:
          "Course step 3 rules section for AGENTS.md (replaces the previous stage's rules; the rest of the file stays as is)",
        i18nPre: 'template',
        content:
          "Current stage: the learner's manual work with OpenSpec (course step 3). OpenSpec planning documents and requirements traceability are allowed. At this stage, the application is neither developed nor tested: all inherited and new requirements remain in the active change with incomplete tasks. Code, implementation of tasks, archiving, moving the requirements delta, and closing implementation tasks are prohibited. The model is used only in a separate optional exercise after the step 3 documents are accepted.",
      },
    ],
    screenshots: [
      {
        src: 'assets/route-r3-vscode-init-current.jpg',
        previews: [
          {
            src: 'assets/route-r3-vscode-init-current-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-r3-vscode-init-current-1152.webp',
            width: 1152,
          },
        ],
        width: 1152,
        height: 768,
        alt: 'VS Code Explorer after openspec init --tools none on the course/demo/stage-3-reset-years branch: .agents/skills expanded, with the openspec router and the openspec-explore, openspec-propose and openspec-update-change skills, and the new openspec root with changes, specs and config.yaml; the editor shows the created config.yaml with schema: spec-driven and Language: ru.',
        caption:
          'Actual screenshot after openspec init --tools none on the demo branch course/demo/stage-3-reset-years: marker 1 — .agents/skills with the openspec router and three planning skills, which were already in the working copy; marker 2 — the openspec root created by the command, with config.yaml open. The screenshot does not confirm updates to AGENTS.md and README.md — check them in your own working copy.',
        markers: [
          {
            label: '1',
            left: 4.5,
            top: 12.4,
            width: 21,
            height: 20.4,
          },
          {
            label: '2',
            left: 4.5,
            top: 43.9,
            width: 15.5,
            height: 11.8,
          },
        ],
      },
    ],
    figure,
    nextUse: { href: '#step-04' },
  },
];
