import type { LearnerStep } from '../../../../../../scripts/learner-guide-types.ts';

export const steps: LearnerStep[] = [
  {
    anchor: 'step-01',
    title: 'Create intent.md and open it as Markdown',
    why: "An intent (intent.md) is a short document: what problem we're solving, what the change includes, and where the task is tracked. It's written before the requirements so that everyone understands the goal the same way. Markdown formats plain text: # followed by a space is a heading, - followed by a space is a list item, [text](address) is a link, and a blank line separates paragraphs. Later, Git will show changes to this text line by line.",
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="Diagram; in a narrow window, horizontal scrolling is available"><svg viewBox="0 0 1200 302" role="img" aria-labelledby="course0a-md-t course0a-md-d" data-narrow="steps"><title id="course0a-md-t">One intent.md: text and preview</title><desc id="course0a-md-d">The same file: first the formatting marks, then the readable document.</desc><defs><marker id="course0a-md-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24.0" y="24" width="500.0" height="254" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text x="42.0" y="60" class="course-figure__title">The intent.md file</text><text x="42.0" y="96" class="course-figure__small"># Export rows to CSV</text><text x="42.0" y="124" class="course-figure__small">## Problem</text><text x="42.0" y="152" class="course-figure__small">All rows go into the CSV.</text><text x="42.0" y="188" class="course-figure__small">## Boundaries</text><text x="42.0" y="220" class="course-figure__small">- Only product A changes.</text><text x="42.0" y="250" class="course-figure__small">- Product B is not affected.</text></g><path d="M524.0 104h152" stroke="#216650" stroke-width="2.5" marker-end="url(#course0a-md-arrow)"/><text x="600.0" y="90" text-anchor="middle" class="course-figure__small course-figure__arrow-label">Preview</text><g><rect x="676.0" y="24" width="500.0" height="254" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text x="694.0" y="60" class="course-figure__title">Preview</text><text x="694.0" y="92" class="course-figure__title" style="font-size:24px;font-weight:700">Export rows to CSV</text><text x="694.0" y="132" class="course-figure__title">Problem</text><text x="694.0" y="156" class="course-figure__small">All rows go into the CSV.</text><text x="694.0" y="188" class="course-figure__title">Boundaries</text><text x="694.0" y="220" class="course-figure__small">• Only product A changes.</text><text x="694.0" y="250" class="course-figure__small">• Product B is not affected.</text></g></svg></div><figcaption>The same file: first the formatting marks, then the readable document.</figcaption></figure>',
    },
    actions: [
      'In VS Code: Create a practice folder, and inside it a folder <code>without-git</code>. Open it in VS Code and create <code>intent.md</code>. Paste the text below. The PILOT-001 task link is fictional; in a real intent.md, reference your own task.',
      'In VS Code: Save the file: Windows/Linux <kbd>Ctrl+S</kbd>, macOS <kbd>Cmd+S</kbd>.',
      'In VS Code: Open the Markdown preview: Windows/Linux <kbd>Ctrl+Shift+V</kbd>, macOS <kbd>Cmd+Shift+V</kbd>. Preview beside the text: Windows/Linux <kbd>Ctrl+K</kbd>, then <kbd>V</kbd>; macOS <kbd>Cmd+K</kbd>, then <kbd>V</kbd> — press the keys one after another. Or choose <strong>Open Preview</strong> (open preview) in the editor menu. Compare the heading and the list in both views. This is preparing text in the editor.',
    ],
    gitNote: 'No Git command is needed for the Markdown preview.',
    result:
      'One source file and its readable view, with the same text in both. The preview shows the heading, the boundaries as a list, and the task number. README.md is the first file in a repository: it explains what the product is and where to start. Learn more in the section <a href="p4-metarepository.html#readme-agents">README.md and AGENTS.md</a>.',
    trouble:
      "If a heading or list isn't formatted, check for a space after # or - and a blank line between blocks.",
    advanced:
      '<details class="beginner-extra"><summary>Extra: a table, an image, code and a Mermaid diagram</summary><div class="beginner-extra__body"><p>Once you\'ve finished the main step, extend the same intent.md. Download <a href="examples/intent-markdown/intent.md" download>Download .md</a> and <a href="examples/intent-markdown/export-button.svg" download>export-button.svg</a> in the same folder: the image is linked by a relative path. Open the preview and compare it with the source below.</p><div class="step-example"><strong>The intent.md file</strong><pre tabindex="0"><code># Export filtered rows to CSV\n\n## Problem\nThe CSV includes **all** report rows, although the user filtered only the needed ones.\n\n&gt; User: “I filtered 120 rows, but the file has 4,000.”\n\n## Boundaries\n| Case | Expected result |\n| --- | --- |\n| The filter selects 120 rows | The CSV has 120 rows and a header row |\n| The filter selects no rows | The export button is disabled |\n| More than 10,000 rows | The system asks to narrow the filter |\n\n- Only export in product A changes.\n- Product B is *not affected*.\n\n![The “Export to CSV” button above the report table](export-button.svg)\n\nExample export file:\n\n```csv\nDate;Amount\n01.10.2026;1200\n```\n\n```mermaid\nflowchart LR\n  F[Filter] --&gt; N{How many rows?}\n  N --&gt;|0| D[Button disabled]\n  N --&gt;|up to 10,000| C[CSV file]\n  N --&gt;|more than 10,000| S[Narrow the filter]\n```\n\n## Before approval\n- [x] The problem is described in the user words\n- [ ] The decision owner has confirmed the boundaries\n\n## Task\n`[PILOT-001](https://jira.example.invalid/browse/PILOT-001)`\n</code></pre></div><p><code>**text**</code> — bold, <code>*text*</code> — italic, <code>&gt;</code> at the start of a line marks a quote. A table is made of lines with <code>|</code>; the second line <code>| --- |</code> separates the heading. <code>![caption](file)</code> — an image; screen readers read its caption aloud.</p><p>Three backticks open and close a code block; the word after them names the language. The block <code>mermaid</code> turns into a diagram. <code>- [ ]</code> and <code>- [x]</code> — checklist items: GitLab shows them as checkboxes, while the VS Code preview shows them as plain text.</p><p>Where the diagram is shown: the VS Code preview renders Mermaid natively starting with version 1.121 (May 2026); in older versions, install the Markdown Preview Mermaid Support extension. GitLab shows the diagram when you view the file. If you see the source text instead of the diagram, check the editor version and the block\'s closing backticks.</p><p>On the older GitLab 15.10 instance, if you see “Syntax error in graph” instead of the diagram, put the arrow label in quotes, for example <code>--&gt;|"1–10 000"|</code>.</p></div></details>',
    links: [],
    nextUse: { href: '#step-02' },
    example: {
      label: 'intent.md: first version',
      content:
        '# Export filtered rows to CSV\n\n## Problem\nThe CSV contains every row of the report, although the user filtered only the rows they need.\n\n## Boundaries\n- Only the export in product A changes.\n- Product B is not affected.\n\n## Task\n`[PILOT-001](https://jira.example.invalid/browse/PILOT-001)`\n',
    },
  },
  {
    anchor: 'step-02',
    title: 'Compare two manual copies',
    why: 'Understand why change history matters. Git keeps every version of a single file with its reason and author, instead of a pile of copies.',
    figure: {
      html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="Diagram; in a narrow window, horizontal scrolling is available"><svg viewBox="0 0 1200 172" role="img" aria-labelledby="course0a-copies-t course0a-copies-d" data-narrow="cards"><title id="course0a-copies-t">Two manual copies, no Git yet</title><desc id="course0a-copies-d">Without Git, the first and the modified versions are stored in two separate files.</desc><defs><marker id="course0a-copies-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="24.0" y="24" width="544.0" height="124" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text x="42.0" y="60" class="course-figure__title">intent-1.md</text><text x="42.0" y="96" class="course-figure__small">First version</text><text x="42.0" y="124" class="course-figure__small">Without the empty result</text></g><g><rect x="632.0" y="24" width="544.0" height="124" rx="12" fill="#fffdf8" stroke="#c6c9be" stroke-width="1.5"/><text x="650.0" y="60" class="course-figure__title">intent-2.md</text><text x="650.0" y="96" class="course-figure__small">Same start</text><text x="650.0" y="124" class="course-figure__small">+ Empty result: headers.</text></g></svg></div><figcaption>Without Git, the first and the modified versions are stored in two separate files.</figcaption></figure>',
    },
    actions: [
      'In VS Code: in <code>without-git</code> rename intent.md to <code>intent-1.md</code>. Make a copy of it <code>intent-2.md</code> and add the item “- An empty result is exported as a file with column headers only” to the “Boundaries” list. Save the file.',
      'In VS Code: in the file list (Explorer), right-click <code>intent-1.md</code> and choose <strong>Select for Compare</strong>. Then right-click <code>intent-2.md</code> and choose <strong>Compare with Selected</strong>. The previous version opens on the left and the new one on the right, with the added line highlighted. You can compare any two files this way, for example the third version with the first, but copies pile up quickly: from here on, Git takes over this job.',
      'In VS Code: Next to <code>without-git</code> create a separate folder <code>with-git</code>. Copy the first version into it under the name <code>intent.md</code>. From here on, work only with this one file. For now, we are comparing ordinary files.',
    ],
    gitNote: "You don't need a Git command to compare two files.",
    result:
      'You see the old and new versions, but you keep them as separate files. intent-1.md has no empty-result item. intent-2.md has it, and the comparison highlights the added line. These copies do not form a Git history yet.',
    trouble:
      'If the new item also ended up in intent-1.md, remove it there; the first copy must stay unchanged. If the “with-git” folder does not exist, create it next to “without-git”. If Compare with Selected is missing from the menu, first choose Select for Compare on the first file. On a Mac, use Control+click to open the context menu.',
    advanced: null,
    screenshots: [
      {
        src: 'assets/route-0a-vscode-compare-two-files.png',
        previews: [
          {
            src: 'assets/route-0a-vscode-compare-two-files-600.webp',
            width: 600,
          },
          {
            src: 'assets/route-0a-vscode-compare-two-files-1200.webp',
            width: 1200,
          },
        ],
        width: 2880,
        height: 1800,
        alt: 'Comparison of intent-1.md and intent-2.md in VS Code: the previous version is on the left, the new one on the right; the added line “An empty result is exported as a file with column headers only” is highlighted in green.',
        caption:
          'This is how a comparison of two files looks in VS Code: intent-1.md on the left, intent-2.md on the right, with the added line highlighted. The screenshot shows the result of the step, not the menu.',
      },
    ],
    links: [],
    nextUse: { href: '#step-03' },
  },
];
