import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';

import { steps as documentsSteps } from './stage-0a-documents.ts';
import { steps as local_gitSteps } from './stage-0a-local-git.ts';
import { steps as gitlab_entrySteps } from './stage-0a-gitlab-entry.ts';
import { steps as mrSteps } from './stage-0a-gitlab-review-mr.ts';
import { steps as gitlabFeedbackMergeSteps } from './stage-0a-gitlab-review-feedback-merge.ts';
import { steps as gitlabPullSteps } from './stage-0a-gitlab-pull.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['0a'].title,
  summary:
    'Write a short intent (intent.md) in Markdown: what is needed and why. Save its history in Git and try a different boundary in a separate branch. Then, if you have a GitLab training project and a reviewer, send the new change to your colleagues and get the accepted version back.',
  rationale:
    '<p>Both people and an AI model work with the documents, so we treat documents as code: we write them in Markdown, keep versions in Git, and store requirements in the repository next to the code. The model uses only the sources available to it, and a person checks the result.</p>',
  output:
    'One intent.md, four history entries and a boundary accepted on your computer. After the shared part: one accepted Merge Request (MR) and an updated main on your computer.',
  check: [
    {
      id: 'preview-heading-sections',
      text: 'The intent.md preview shows the heading, sections, the list of boundaries and the task link.',
    },
    {
      id: 'empty-result-disabled',
      text: 'After the computer steps, main says the export button is disabled when the result is empty; the first text is available in the history.',
    },
    {
      id: 'history-four-commits',
      text: 'After steps 1–7, the history contains four Commit entries; draft.txt exists on the computer outside Git.',
    },
    {
      id: 'shared-part-merged',
      text: 'After the shared part, the same MR is merged and main on your computer contains the 10,000-row limit item. If you skipped the GitLab part, check off only the result of the computer steps.',
    },
  ],
  next: 'sdd',
  steps: [
    ...documentsSteps,
    ...local_gitSteps,
    ...gitlab_entrySteps,
    ...mrSteps,
    ...gitlabFeedbackMergeSteps,
    ...gitlabPullSteps,
  ],
  roles: [
    'The author drafts intent.md, checks the diff and saves the change in their own branch.',
    'The tech lead and another analyst review it: they read the Merge Request and leave a comment on a line. The product owner approves it.',
    'The project owner sets the target branch and Merge conditions; a member with the required permissions performs the Merge.',
  ],
  corporate:
    'The organizer provides a specific GitLab repository, the target branch and the review rules. The reviewer reads the latest version, and a member with the required permissions does the Merge.',
  workaround:
    'Complete the seven steps on your computer and save intent.md with its history. Return to the shared part once you have the address and access.',
  learning: [
    'Format Markdown and check its preview.',
    'Tell apart saving a file, selecting changes and recording a version.',
    'Compare history, work in a branch, and accept it on your computer.',
    'Push a new change to GitLab, reply to a comment and get the accepted version.',
  ],
  application:
    'For personal documents, steps 1–7 on your computer are enough: this is how you keep notes, requirement drafts, and settings. Steps 8–14 are needed when colleagues review the document: the same Push, Merge Request, review, and Pull work for text and code in any GitLab project.',
  tools: ['Git', 'VS Code', 'Markdown', 'GitLab, if you have been granted access'],
};
