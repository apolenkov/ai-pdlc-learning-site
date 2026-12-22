import type { LearnerStep } from '../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    title: 'Make your own copy of the empty base and open the sources',
    why: 'The organizer has already set up OpenSpec. The base contains rules and source files; there are no requirements or changes yet. The documents are kept as read-only sources.',
    actions: [
      'Get the empty base from the organizer: <code>docs/legacy/</code> with the requirements document, the Confluence export and the analyst’s observations (observed-2026.md), empty <code>intents/</code>, <code>openspec/specs/</code> and <code>openspec/changes/</code>. OpenSpec is already set up.',
      'Make your own copy of the base, open it in VS Code and check the assigned branch, as in <a href="s4-product.html#step-02">step 5 “Product context”, step 2</a>. Use the legacy base provided by the organizer.',
      'Create a personal branch <code>course/&lt;LOGIN&gt;/stage-4-legacy</code>. Source files <code>docs/legacy/</code> read only; working edits will go in the change folder.',
      'Open the requirements document from <code>docs/legacy/</code> in Word: “Save As → Plain Text”. Save the export next to the original as <code>docs/legacy/tz-2021.txt</code>, in UTF-8; leave the original Word file unchanged.',
      'For the Confluence page, save a text export to <code>docs/legacy/confluence-page.txt</code>, in UTF-8. If export is unavailable, get a text copy from the organizer; at the top of the file, include a link to the source page.',
      'In VS Code: open <code>docs/legacy/tz-2021.txt</code>, <code>docs/legacy/confluence-page.txt</code> and the provided <code>docs/legacy/observed-2026.md</code>. In your message to the model, list these three paths: they are persistent sources to read in later requests, not just attachments to the current chat. After checking the exports against the originals, include them in the first commit on your branch together with the analysis result; do not change the source documents or observations.',
    ],
    links: [
      ['2021 requirements document · Word', 'examples/legacy-calculator/tz-2021.docx'],
      ['Confluence page', 'examples/legacy-calculator/confluence-page.html'],
      ["Analyst's observations", 'examples/legacy-calculator/observed-2026.html'],
    ],
    gitNote: 'Exporting documents and having the model read them does not require a Git command.',
    result:
      'Your copy of the provided base and your personal branch are open. The texts of the two documents and the observations are available to the model; the sources are preserved.',
    trouble:
      'If the base already contains requirements or changes, confirm with the organizer that it is the legacy base. If you have no access to Word or text export, get a text copy from the organizer and keep the link to the source document.',
    advanced: null,
    nextUse: { href: '#step-03' },
  },
];
