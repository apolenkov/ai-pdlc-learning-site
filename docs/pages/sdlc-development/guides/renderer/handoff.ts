import { renderExample } from './examples.ts';

type HandoffKind = 'markdown' | 'repo-local' | 'store';

const handoffKind = (id: string): HandoffKind =>
  id === '3-star' || id === '4-legacy' || id === '4-new'
    ? 'store'
    : id === '3'
      ? 'repo-local'
      : 'markdown';
const handoffSources = {
  markdown:
    'Give the developer specification.md from your accepted branch, along with links to the branch and the Merge Request (MR), the scenarios, and the review link if the guide calls for a review. The developer works in a separate checkout of the ai-pdlc-learning-stage-3 service. The first two practice repositories remain the source of requirements, not a place to write code.',
  'repo-local':
    'Hand over the link to the accepted branch and the merge request (MR) for step 3 “Change in OpenSpec”, the current main spec, all active changes and the traceability table (requirements-traceability.md). For the end-to-end route, the main spec may be empty; the developer changes code only in a separate checkout of the service after a new authorization.',
  store:
    'This handoff happens after the change is accepted and belongs to the development stage. Pass on the store name sdd-credit-calculator-product-meta, the path to its root, the planning version (commit), the service code version as a separate item, and the full list of active changes. In the full example these are add-reset-and-years-term, add-payment-summary, and limit-credit-amount. Requirements are edited in ai-pdlc-learning-stage-4-requirements, a combined training Store example with context. The historical name sdd-credit-calculator-product-meta does not define the working model. In a real product, the meta-repo holds context and links, and a separate &lt;product&gt;-specs holds the requirements. .workspace stays read-only, and the code lives in a separate ai-pdlc-learning-stage-4-code.',
};
type HandoffCommand = Readonly<{ label: string; lead: string; command: string; see: string }>;
const handoffCommands: Readonly<Record<HandoffKind, readonly HandoffCommand[]>> = {
  markdown: [
    {
      label: 'Switching to the working copy',
      lead: 'Go to the service working copy.',
      command: 'cd "/path/to/working/ai-pdlc-learning-stage-3"',
      see: "You'll see the terminal prompt in the working copy folder.",
    },
    {
      label: 'Branch check',
      lead: 'Check the branch and that the change list is clean.',
      command: 'git status --short --branch',
      see: "You'll see the branch name and an empty list of changes.",
    },
    {
      label: 'Installing dependencies',
      lead: 'Install the project dependencies.',
      command: 'npm ci',
      see: "You'll see the packages install without errors.",
    },
    {
      label: 'Project check',
      lead: 'Run the project checks.',
      command: 'npm run check',
      see: 'You will see a successful check result.',
    },
  ],
  'repo-local': [
    {
      label: 'Switching to the planning repository',
      lead: 'Go to the planning repository.',
      command: 'cd "/path/to/planning repository"',
      see: 'You will see the terminal prompt in the repository folder.',
    },
    {
      label: 'Branch check',
      lead: 'Check the branch and that the change list is clean.',
      command: 'git status --short --branch',
      see: "You'll see the branch name and an empty list of changes.",
    },
    {
      label: 'Version identifier',
      lead: 'Look up the ID of the saved version.',
      command: 'git rev-parse HEAD',
      see: 'You will see the full 40-character version identifier; check it against the handed-off version.',
    },
    {
      label: 'List of active changes',
      lead: 'Check the list of active changes.',
      command: 'openspec status --all --json',
      see: 'You will see JSON with the list of active changes; check the contents against the handoff.',
    },
    {
      label: 'Change structure check',
      lead: 'Check the form of the change.',
      command: 'openspec validate add-reset-and-years-term --strict',
      see: "You will see the line Change 'add-reset-and-years-term' is valid; on errors, the file and rule number.",
    },
  ],
  store: [
    {
      label: 'Going to the requirements folder',
      lead: 'Go to the requirements folder.',
      command: 'cd "/path/to/ai-pdlc-learning-stage-4-requirements"',
      see: 'You will see the terminal prompt in the requirements folder.',
    },
    {
      label: 'List of stores',
      lead: 'Check the list of stores.',
      command: 'npm exec openspec -- store list --json',
      see: 'You will see JSON with the stores and their paths. Check sdd-credit-calculator-product-meta.',
    },
    {
      label: 'Store check',
      lead: 'Check the store status.',
      command: 'npm exec openspec -- store doctor sdd-credit-calculator-product-meta --json',
      see: 'You will see JSON with the store root and status. There should be no errors.',
    },
    {
      label: 'List of active changes',
      lead: 'Check the list of active changes in the store.',
      command:
        'npm exec openspec -- status --all --json --store sdd-credit-calculator-product-meta',
      see: 'You will see JSON with the store root and active changes. Check the contents against the handoff.',
    },
  ],
};
const renderHandoffCommands = (kind: HandoffKind) =>
  `<h4>Developer preparation</h4><ol class="step-actions">${handoffCommands[kind]
    .map(
      ({ label, lead, command, see }) =>
        `<li>${lead} In the terminal:${renderExample({ label, content: command })}${see}</li>`,
    )
    .join('')}</ol>`;
const afterImplementationCommands = `<h4>After implementation · working service root</h4><ol class="step-actions"><li>Check the project. In the terminal:${renderExample({ label: 'Post-implementation check', content: 'npm run check' })}You will see a successful check result.</li><li>Start the server. In the terminal:${renderExample({ label: 'Starting the server', content: 'npm run dev' })}You'll see the local server address; the server runs until Ctrl+C.</li></ol>`;
const handoffMessages = {
  markdown:
    'Read the supplied specification.md in the accepted branch and the working service instructions. Check the full cumulative contract, not only the latest requirement. Show the folder, branch, differences from current behavior, and implementation and verification plan. Do not change code yet. Wait for separate authorization to implement.',
  'repo-local':
    'Read the current main spec and all of add-reset-and-years-term and add-payment-summary, if it exists, using the provided link to the accepted branch. Confirm the requirements root and that the working directory is clean. Show the full list of incomplete requirements and a plan for future implementation without inventing the current state. Do not change code or run implementation (Apply) yet. Wait for separate authorization.',
  store:
    'Read docs/course/planning-provenance.json and every active Change in Store sdd-credit-calculator-product-meta with explicit --store. Confirm the Store root, planning version, and service version separately; do not edit .workspace. Show the order of future implementation and checks for the final contract. Do not run Apply or change code yet. Wait for separate authorization.',
};
// Where an accepted change reaches the main specification: development stage, not this course.
const archiveNote = (id: string, handoffKind: HandoffKind): string =>
  handoffKind === 'markdown' && id !== 'delivery'
    ? `<h3>When a change enters the main specification</h3><p>In course steps 1–2, the spec is a single file <code>specification.md</code>, there is no archiving: the merged branch is the current version. How this works in OpenSpec — <a href="p1-zachem.html#step-05">preparation “Why we are changing the process,” step 5</a>.</p>`
    : id === '4-legacy'
      ? `<h3>When the main specification appears</h3><p>For <code>baseline-current-state</code> no implementation: <code>tasks.md</code> contains checks of scenarios against observations, which the analyst confirms. Right after acceptance, a developer or the facilitator runs <code>openspec archive baseline-current-state</code>. This is the development stage, not a course step. ADDED requirements become the main spec <code>openspec/specs/&lt;компонент&gt;/spec.md</code>, and the change is saved in <code>openspec/changes/archive/&lt;дата&gt;-baseline-current-state/</code>. The analyst checks the result against the accepted change. The main spec is never edited by hand, not even the first one. <a href="p1-zachem.html#step-05">preparation “Why we are changing the process,” step 5</a>.</p>`
      : `<h3>When a change enters the main specification</h3><p>This is the development stage, not analysis: after implementing and accepting the code, the developer runs <code>openspec archive &lt;имя изменения&gt;</code>. The diff is carried into the main specification <code>openspec/specs/&lt;возможность&gt;/spec.md</code>, and the change folder is moved to <code>openspec/changes/archive/&lt;дата&gt;-&lt;имя&gt;/</code>. The analyst checks that the main specification matches the accepted change. Where to look: these two folders in the requirements repository; see the diagram — <a href="p1-zachem.html#step-05">preparation “Why we are changing the process,” step 5</a>, panels 4–5.</p>`;

const implementationHandoff = (
  id: string,
  handoffKind: HandoffKind,
  archiveNote: string,
): string => {
  const developerHandoffUrl =
    handoffKind === 'store'
      ? 'https://github.com/apolenkov/ai-pdlc-learning-site/blob/69a6f7ac94cfc84ed04eac8072e5bf4cff2fc8e2/docs/developer-handoff.md'
      : 'https://github.com/apolenkov/ai-pdlc-learning-site/blob/17d105dc714948f317ef78804df1eec38f3acf8d/docs/developer-handoff.md';
  const messageExample = {
    label: "The developer's first message to the model",
    content: handoffMessages[handoffKind],
    i18nPre: 'prompt' as const,
  };
  const renderedMessageExample = renderExample(
    messageExample,
    'strong',
    true,
    messageExample.i18nPre,
  );
  const implementationHandoffBody = `<div class="beginner-extra__body"><p>${handoffSources[handoffKind]}</p><p>Agreed source first → folders and branch → plan → separate permission to write code. These commands check the preparation and the plan; they don't do the implementation.</p>${renderHandoffCommands(handoffKind)}${renderedMessageExample}${handoffKind === 'store' ? `<p><strong>Next: the workshop.</strong> <a href="d1-delivery.html">step 7 “Development workshop”</a>: code, independent review, acceptance by the developer and the analyst, merge into main of the forks, and archive.</p>` : ''}<p>Only after permission does the developer carry out the plan, check the entire cumulative contract and start the service. Green checks on the initial baseline don't mean the new features are ready.</p>${afterImplementationCommands}<p>Open the URL from the terminal and check the agreed scenarios in the browser. If the branch, root or SHA does not match, stop. Do not discard other people's edits.</p>${archiveNote}<p><a href="d1-delivery.html">step 7 “Development workshop”</a> · <a href="${developerHandoffUrl}">Detailed commands for the developer handoff</a></p></div>`;
  return id === '0' ||
    id === '0a' ||
    id === '1' ||
    id === 'sdd' ||
    id === '4-team' ||
    id === 'architecture' ||
    id === 'testing' ||
    id === 'release' ||
    id === 'observation' ||
    id === 'delivery' ||
    id === 'i1' ||
    id === 'i2' ||
    id === 'i3' ||
    id === 'i4'
    ? ''
    : id === '4-legacy'
      ? `<details class="beginner-extra" id="implementation"><summary>After acceptance · the developer or organizer archives it</summary><div class="beginner-extra__body">${archiveNote}</div></details>`
      : id === '4-new'
        ? `<details class="beginner-extra" id="implementation"><summary>After acceptance · implementation and archive in the development stage</summary><div class="beginner-extra__body"><p>Once the change is accepted, the developer prepares a plan and gets separate permission to write code; implementation and acceptance belong to the development stage.</p>${archiveNote}<p><a href="d1-delivery.html">step 7 “Development workshop”</a></p></div></details>`
        : id === '3-star'
          ? `<details class="card card--wide beginner-extra" id="implementation"><summary>Handoff to the developer after the change is accepted</summary>${implementationHandoffBody}</details>`
          : `<details class="beginner-extra" id="implementation"><summary>Handing off to development · after the change is accepted</summary>${implementationHandoffBody}</details>`;
};

export const guideHandoff = (id: string) => {
  const kind = handoffKind(id);
  const note = archiveNote(id, kind);
  return { archiveNote: note, implementationHandoff: implementationHandoff(id, kind, note) };
};
