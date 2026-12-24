import type { GuideContent } from '../../../../../scripts/learner-guide-types.ts';
import { courseStepLabel } from './references.ts';

/** The same tools for the lessons of testing, release and observation. */
const toolsPreparation =
  '<p><strong>For this guide:</strong> you need <a href="../corporate-resources.html#git">Git</a>, <a href="../corporate-resources.html#tools">Node.js and OpenSpec CLI</a> and <a href="../corporate-resources.html#tools">VS Code</a>; the model is optional.</p>';

/** Testing and release also work with the code. */
const codePreparation = `${toolsPreparation}<p>Open the requirements folder and the code folder.</p>`;

export const accessPreparation: GuideContent['accessPreparation'] = {
  '0': '<p>Open the diagram and read the caption.</p>',
  '1': '<p><strong>Before the first step:</strong> prepare <a href="../corporate-resources.html#jira">Jira</a>, <a href="../corporate-resources.html#git">Git, SSO, and the corporate fork</a>, as well as <a href="../corporate-resources.html#tools">Git and VS Code</a>. <code>main</code> is protected; work only in <code>course/your_login/...</code>. First create a fork, then clone it: <code>origin</code> will become your fork\'s URL, where your personal branches and Merge Requests will stay.</p><p>For the “With the model” blocks, set up once <a href="../corporate-resources.html#kilo-vscode">Kilo Code</a> (a VS Code extension for working with the model) and check that the corporate model responds. Then continue in the same folder and branch. Keys and connection settings stay out of the chat and Git; do not give the model secrets or corporate data that are not part of the assignment.</p>',
  '2': '<p><strong>For this guide:</strong> continue in the same working copy. Check <a href="../corporate-resources.html#jira">Jira for the task and discussion</a> and <a href="../corporate-resources.html#git">Git, SSO, and the corporate fork</a>. Both personal branches and the merge request stay in this fork; publish the branches to <code>origin</code>.</p><p>The “With the model” blocks are optional. They require <a href="../corporate-resources.html#kilo-vscode">Kilo in VS Code</a>: if you did not set it up in course step 1, prepare it now. Do not give the model secrets or corporate data that are not in the assignment.</p>',
  '3': '<p><strong>For this guide:</strong> check <a href="../corporate-resources.html#jira">Jira for the change</a> and <a href="../corporate-resources.html#git">Git, SSO and permissions for a personal branch and a merge request</a>. Both personal branches and the merge request stay in your fork — your own copy of the repository on the server. Node.js 26 LTS (OpenSpec minimum: 22.20.0) and <a href="../corporate-resources.html#tools">OpenSpec CLI</a> install before step 3 “Change with OpenSpec”; the commands are on the linked resources page.</p><p>The “With the model” blocks are optional. They require <a href="../corporate-resources.html#kilo-vscode">Kilo in VS Code</a>: if you did not set it up in course step 1, prepare it now. Do not give the model secrets or corporate data that are not in the assignment.</p>',
  architecture:
    '<p><strong>For this guide:</strong> you need <a href="../corporate-resources.html#tools">VS Code and OpenSpec CLI</a>; the model is optional.</p>',
  delivery:
    '<p>Together — prepare <a href="../corporate-resources.html#git">Git and personal forks</a>, <a href="../corporate-resources.html#tools">OpenSpec CLI</a> and <a href="../corporate-resources.html#kilo-vscode">VS Code with Kilo and an approved model</a>. Source handoff is in <a href="s4-product.html">step 5 “Product context”</a>; the workshop continues after the accepted change.</p>',
  testing: codePreparation,
  release: codePreparation,
  observation: `${toolsPreparation}<p>Open the requirements folder.</p>`,
  '4-team':
    '<p><strong>For this guide:</strong> you only need a browser. You will need Git, Node.js and OpenSpec CLI in the step 5 “Product context” practice: <a href="../corporate-resources.html#tools">set them up in advance</a>.</p>',
  '4-new':
    '<p><strong>Before this guide:</strong> get an empty repository from the organizer, prepare <a href="../corporate-resources.html#git">Git and your own copy</a>, <a href="../corporate-resources.html#tools">OpenSpec CLI</a> and <a href="../corporate-resources.html#kilo-vscode">VS Code with Kilo and an approved model</a>. You create the environment in step 3; there is no product or main spec yet.</p>',
  '4-legacy':
    '<p><strong>Before this guide:</strong> get an empty legacy base from the facilitator, prepare <a href="../corporate-resources.html#git">Git and your copy of the base</a> and <a href="../corporate-resources.html#kilo-vscode">VS Code with Kilo and an approved model</a>. Sources stay read-only; OpenSpec is already set up.</p>',
  '0a': '<p>Run all commands in the current exercise folder. You do steps 1–7 on your computer: they build a single intent.md with history. Steps 8–14 continue it in GitLab.</p>',
  i1: '<p><strong>For this guide:</strong> you need a browser and a text editor.</p>',
  i2: '<p><strong>For this guide:</strong> you only need a browser.</p>',
  i3: '<p><strong>For this guide:</strong> you only need a browser.</p>',
  i4: '<p><strong>For this guide:</strong> a browser for reading. To submit intent.md for review, you will need <a href="../corporate-resources.html#git">Git, SSO, and permission to push branches to GitLab</a> and <a href="../corporate-resources.html#tools">Git and VS Code</a> on your computer.</p>',
  sdd: '<p><strong>For this guide:</strong> you only need a browser. You\'ll need Node.js and the OpenSpec CLI in step 3 “Change with OpenSpec” — <a href="../corporate-resources.html#tools">set them up in advance</a>. On Windows and in VDI, installation requires a request approved by information security and IT.</p>',
  '3-star': `<p><strong>Check before you start:</strong></p><ul><li><a href="../corporate-resources.html#kilo-vscode">Kilo in VS Code</a> opens (the model skill is already in the issued baseline)</li><li><a href="../corporate-resources.html#git">Git is installed</a></li><li>the organizer has issued your step 5 “Product context” baseline</li><li><a href="../corporate-resources.html#jira">you have permissions in your team's Jira project</a></li></ul><p>OpenCode is an option only for a personal computer.</p><p>Before the practice, it helps to read <a href="s4-team.html">how the product team works — step ${courseStepLabel('4')}</a>: roles, repository layout, permissions, and the request template.</p>`,
};
