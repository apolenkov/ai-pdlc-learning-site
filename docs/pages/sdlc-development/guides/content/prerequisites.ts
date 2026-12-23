import type { GuideContent } from '../../../../../scripts/learner-guide-types.ts';
import { courseStepLabel } from './references.ts';

export const prerequisites: GuideContent['prerequisites'] = {
  '0': [
    'A browser is enough to read the diagram.',
    'A text editor is enough for the Intent (intent.md). Git and Markdown are covered in <a href="p2-git.html">prep: "Markdown, Git, GitLab"</a>.',
  ],
  '1': [
    'Git and a Markdown editor are available.',
    'On Windows or a virtual desktop (VDI), <a href="../corporate-resources.html#installation-request">submit an installation request</a> and get approval from information security and IT before you install anything.',
    'You can create a fork, your own copy of the repository on the server. If forks are not allowed, tell the organizer.',
    "You have access to the training repository and to your team's project in Jira.",
    'The training repository is private: if the link does not open, request access from the organizer.',
  ],
  '2': [
    'Git and a Markdown editor are available. For the main route, the same step 1 “Requirements in Git” working copy is open.',
    'The repository URL and your personal course step 1 branch are kept. The step 2 “Review and agree” branch is created from that branch in the same working copy, without re-cloning or importing.',
    'Ready to review the latest version: the product owner (approval), the analyst and tech lead (comments); the architect joins when a trigger applies or in a dispute. The reviewing analyst is not the request author: authors do not approve their own requests. The acceptance rule is in <a href="#acceptance-rule">section 7</a>.',
  ],
  '3': [
    'For the main route, the same working copy from course steps 1–2 is open, and its list of changes is empty. A link to the accepted merge request and your personal course step 2 branch are enough. If needed, the organizer provides the exact version.',
    'Git, Node.js 26 LTS (OpenSpec minimum: 22.20.0), and the official OpenSpec CLI are installed; the separate learning sample is used only when starting directly from step 3 “Change with OpenSpec”.',
    'The product owner, analyst and tech lead are ready to review the latest version. The architect joins when triggers apply or in a dispute. Implementation is not part of the course step 3 deliverable.',
  ],
  architecture: [
    'The limit-credit-amount change is open in your requirements folder after step 5 “Product context” of the analysis course.',
    'VS Code, Git, and OpenSpec CLI are available; the ready template from the lesson can be filled in an editor without a model.',
  ],
  delivery: [
    "The accepted limit-credit-amount or the organizer's verified kit; the final PLANNING_SHA from step 5 “Product context” and a separate SERVICE_SHA are known.",
    'Two folders side by side: the personal requirements fork and the prepared code copy; the Store and both bootstrap runs are confirmed.',
    'The developer and the analyst are ready to verify the result; the implementation scope is explicitly approved.',
  ],
  testing: [
    'The development workshop is complete: the accepted limit-credit-amount and code are in your personal branch or fork; the code revision is available via git rev-parse HEAD.',
    'VS Code, Git, Node.js 26 LTS (OpenSpec minimum: 22.20.0), and OpenSpec CLI are available; the tests and manual check from the workshop have been run or honestly marked as not checked.',
    'The analyst and quality engineer (QA) are ready to confirm the expected results and the outcome at the revision.',
  ],
  release: [
    'The “Testing and evidence” lesson is complete: verification.md is filled in, check outcomes are tied to the code revision or honestly marked as not checked.',
    'VS Code, Git, Node.js 26 LTS (OpenSpec minimum: 22.20.0), and OpenSpec CLI are available; the verified commit is open in the code folder.',
    'The product owner is ready to decide on release and return; the analyst and developer have prepared the facts.',
  ],
  observation: [
    'The “Release decision” lesson is complete: release.md is filled in: Decision basis, Version, Commit, Environment, Before release, After release, Record draft, Decision made by, Return condition, Way back tested before release, Decision: continue the release or stop and go back; the change intent and the anonymized event log are available.',
    'VS Code, Git, Node.js 26 LTS (OpenSpec minimum: 22.20.0), and OpenSpec CLI are available.',
    'The product owner is ready to look at the outcome and decide whether to keep the change, improve it, or roll it back.',
  ],
  '4-team': [
    `You have completed step ${courseStepLabel('3')} or understand what a change, an Intent and an approval are.`,
    'This page describes the target picture for the product team: roles, repository layout, permissions and the merge request template.',
  ],
  '4-new': [
    'The organizer has provided an empty repository: only README.md; the address and source branch are known.',
    'Git, Node.js 26 LTS (OpenSpec minimum: 22.20.0), OpenSpec CLI, and VS Code with Kilo and an approved model are available.',
    'The product owner is ready to write the intent and answer questions, the analyst leads the work, and the tech lead approves the rules for the model.',
  ],
  '4-legacy': [
    'The organizer provided an empty legacy base: OpenSpec is set up, docs/legacy/ contains two documents, and intents/, openspec/specs/ and openspec/changes/ are empty.',
    'Available: Word to save the requirements document as plain text, a text export of the Confluence page, and observed-2026.md.',
    'Kilo with an approved model is available in VS Code; the product owner, analyst, and tech lead are ready to review the result; the architect joins when triggers apply or in case of disagreement.',
  ],
  '0a': [
    'On Windows or a virtual desktop (VDI), <a href="../corporate-resources.html#installation-request">submit an installation request</a> and get approval from information security and IT before you install anything.',
    'Set up Git, VS Code and a new practice folder outside your work repositories.',
    'For the shared part, get the address of a specific GitLab training repository, access to it, and a reviewer.',
  ],
  sdd: [
    `You've completed the prep “Markdown, Git, GitLab”, or you already know Git and Markdown.`,
    `There’s no practice here: you’ll write up a change in step 3 “Change with OpenSpec”, after step ${courseStepLabel('1')} and step ${courseStepLabel('2')}.`,
  ],
  i1: ['You have read the preparation guide “Why change the process”.'],
  i2: [
    'The beginning of intent.md from step 1 is filled in: problem, outcome, success indicators.',
  ],
  i3: ['intent.md after steps 1–2: problem, impact, boundaries and questions.'],
  i4: [
    'A completed intent.md with all sections in place.',
    "Node.js 26 LTS and npm are installed: the course sources need version 26 or later. The organizer provides the HTTPS URL of the course source repository and access to it. This is not the site URL, and it is not the practice project from the Git preparation. If you don't have the URL or access, request them before running the linter check.",
    'In GitLab: open the course source project you were given → Code → Clone with HTTPS, and copy the URL.<br>In the terminal: from your practice projects folder, clone the course into a new folder. Replace the placeholder with the URL you copied:<pre><code>git clone "&lt;HTTPS address from the organizer&gt;" course-linter</code></pre>You should see a course-linter folder that contains the standards/sdlc-analysis-standard directory. If course-linter already exists, don\'t overwrite it. The organizer will check that it is the right clone.',
    "In the terminal: go to the standard's directory in the course clone:<pre><code>cd course-linter/standards/sdlc-analysis-standard</code></pre>The terminal prompt shows sdlc-analysis-standard. Run the intent:lint command from the first section of this step from here, and give the absolute path to your intent.md, which is in a different working folder.",
  ],
  '3-star': [
    'The input is one of two: your accepted result of step 3 “Change with OpenSpec” or a verified training kit with a clear origin issued by the organizer.',
    'Saved: the exact planning version from course step 3, the list of main specs, and all open changes with unfinished tasks. Human approval has been obtained or honestly marked as pending.',
    "You have permission to create a task in your team's project and link it to the course training epic.",
    'The organizer published the reviewed requirements base and provided six fields: the issued repository URL (META_REPOSITORY_URL), the issued branch name and base version ID (IMPORT_BASE_BRANCH, IMPORT_BASE_SHA), the original requirements version ID (original PLANNING_SHA), the service version ID (SERVICE_SHA), and a link to the review of the original requirements (REVIEW_REFERENCE).',
    'Git, Node.js 26 LTS (OpenSpec minimum: 22.20.0), npm, OpenSpec via npm exec, and VS Code with Kilo Code and an approved model are available. The preparation skill installs dependencies after the repository is copied.',
    'A full run of the setup skill is allowed inside the training copy of the requirements: it may create a missing local link to the store, and it changes another folder only after the old and new paths are confirmed.',
  ],
};
