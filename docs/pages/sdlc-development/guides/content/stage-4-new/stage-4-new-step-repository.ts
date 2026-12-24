import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Empty repository and your own copy',
    why: 'Your personal copy and branch keep your result separate from the shared baseline. The organizer provides the address of an empty repository; do not use a made-up address.',
    actions: [
      'Get an empty repository from the organizer: only <code>README.md</code>. Create a fork — your personal copy on the server — and clone it to your computer following <a href="s4-product.html#step-02">step 5 “Product context”, section “Create a Fork of the Meta-Repository and Clone It via VS Code”</a>, using the address you were given. From that section, you only need the steps about forking and cloning.',
      'Open your copy in VS Code. Check that <code>origin</code> points to your fork, and Source Control has no uncommitted changes.',
      'Create a personal branch via VS Code: click the current branch name in the status bar → <strong>Create new branch</strong> → enter <code>course/&lt;LOGIN&gt;/stage-4-new</code>; instead of <code>&lt;LOGIN&gt;</code> use your own username. The shared <code>main</code> is protected — no one writes to it.',
    ],
    links: [],
    example: {
      label: 'Personal branch · VS Code terminal',
      content: 'git switch -c course/<LOGIN>/stage-4-new',
    },
    result: "Your copy is open in VS Code, with the new project's personal branch checked out.",
    trouble:
      "If you have not been given the address or permissions, request them from the organizer. If Source Control is not empty, save your own changes first; do not discard anyone else's.",
    advanced: null,
    nextUse: { href: '#step-03' },
  },
];
