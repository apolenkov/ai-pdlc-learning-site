import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import { intentFigure } from './intent-figure.ts';
import { steps as acceptanceSteps } from './stage-i4-acceptance.ts';

export const stage: LearnerGuide = {
  title: courseNames.guides['i4'].title,
  summary: 'Input: intent.md with the sections filled in.',
  output:
    "The intent record is accepted. The linter has checked the structure and the reviewer has checked the meaning. The tech lead's and the analyst's comments are resolved, the owner's single approval is recorded, and the handoff to the analyst includes the document revision.",
  check: [
    {
      id: 'linter-structure',
      text: 'The linter has checked the structure: all sections, measurement fields, and change-N identifiers are in place.',
    },
    {
      id: 'meaning-checked',
      text: 'The meaning has been checked: the problem contains no solution, the boundaries and effect can be verified, and the effect has a number or a way to measure it.',
    },
    { id: 'comments-resolved', text: "The tech lead's and the analyst's comments are resolved." },
    {
      id: 'single-approval',
      text: 'There is one approval, from the product owner, and the status is “accepted”.',
    },
    {
      id: 'handoff-recorded',
      text: 'The handoff is recorded: who accepted it, where the decision is, and which revision the approval applies to.',
    },
  ],
  next: '1',
  tools: ['Browser', 'Git', 'GitLab', 'VS Code', 'Node.js 26 LTS'],
  roles: [
    'The tech lead and the analyst review with comments. The product owner approves, and there is only one approval.',
  ],
  corporate: 'Keep intent.md in a branch and open a merge request.',
  workaround:
    'If the meaning changes after the comments, send the change back to the product owner and repeat the round.',
  learning: [
    "Tell apart the linter's automated structure check and the meaning check (done by the reviewer).",
    'Record the handoff: who accepted it, where the decision is, and which revision the approval applies to.',
  ],
  steps: [
    {
      title: 'Two checks: structure and meaning',
      why: 'The structure check answers the question “Are all sections present and all fields filled in?” It is done by the linter, an automated check of the document\'s form. The linter checks the header, the sections, the measurement fields, and the identifiers change-1… The meaning check is done by the reviewer. The reviewer is a person who reads the document and checks three things: it describes a problem, not a solution; the boundaries and the effect can be verified; and the effect has a number or a way to measure it. If there is no “before” value, record it as shown in <a href="i1-effect.html">step 1 of the “Problem and outcome” course</a>. The linter can\'t see meaning. A complete but weak document passes the structure check, and the reviewer sends it back.',
      actions: [
        'Check the structure with the linter. In the terminal: from the standards/sdlc-analysis-standard directory of your course repository clone, run the check on your intent.md in stage1 mode, which is for a stage 1 intent:<pre><code>npm run intent:lint -- "&lt;absolute path to your intent.md&gt;" --mode stage1</code></pre>Success is the line intent lint passed (stage1 mode). If the linter reports violations, fix the sections it names and run the check again.',
        'Go through the meaning checklist: the problem is stated without a solution, the boundaries can be verified, and the effect has a number with a deadline, or a way to measure it.',
        'Sort your findings: the author fixes structure problems, and meaning problems go back to the product owner.',
      ],
      result:
        'You understand the difference between the checks: the linter sees form, and the reviewer sees meaning.',
      trouble:
        'If the linter found no violations but the problem reads like a solution, fix the problem. Only the reviewer catches this kind of error.',
      advanced: null,
      links: [],
      nextUse: { href: '#step-02' },
    },
    {
      title: 'Complete but weak: the structure is fine, but the reviewer sends it back',
      why: "The practice example weak-complete-intent is fully filled in: the header, all sections, the measurement fields, and the identifiers (change-1 onward). The structure linter finds no violations. The meaning is weak, though. The “Problem” section contains a solution (a “Clear” button). The effect is only a formality (the button is convenient, with no number or deadline). The boundaries are vague (it's unclear what stays unchanged). The reviewer returns the document to the product owner with two requests: rewrite the problem without a solution, and state the effect as a number with a deadline or a way to measure it.",
      actions: [
        'Open the weak complete example and confirm that it passes the linter. The sections, fields, and identifiers are all in place.',
        "Find the three meaning errors: a solution in the problem, an effect that can't be measured, and vague boundaries.",
        'Compare it with the strong example: a problem without a solution, and an effect with a number and a date for checking it.',
      ],
      result:
        'You can see how a complete document gets sent back: the linter finds no violations, but the meaning is weak.',
      trouble:
        'If the weak example seems acceptable, read the problem aloud. With a solution in place of a problem, it reads like an order for a button.',
      advanced: null,
      links: [
        ['Weak complete example', 'examples/intent-plan/weak-complete-intent.html'],
        ['Strong Intent record', 'examples/intent-plan/strong-intent.html'],
      ],
      nextUse: { href: '#step-03' },
    },
    {
      title: 'intent.md into the repository: branch, MR, comments, one approval',
      why: 'The product owner writes the meaning of intent.md and approves it; they do not create the MR and do not add commits, otherwise GitLab will not let them approve their own request. The technical MR author is another person, the analyst: they save the text in Git, push the branch and open the request under their own account. The tech lead comments on whether the plan is feasible, the analyst on whether there is enough information for analysis. Here we publish a draft; the final state and the single approval come in the next section. Boundary: request created → approved → merged → main updated.',
      actions: [
        'In the analyst’s working copy, not in the course clone with the linter, update main and create the branch intent/clear-result.',
        'Save the document from steps 1–3 as a new file intents/clear-result/intent.md with the status “draft”; do not change the earlier CSV intent. Commit only this file and push the branch.',
        'In GitLab: the analyst, under their own account, opens Merge requests → New merge request: Source branch — intent/clear-result, Target branch — main. Enter the path intents/clear-result/intent.md, assign Reviewer — the tech lead, and mention the product owner with @ to request approval. Click Create merge request. In a comment, say whether you have enough information for the analysis.',
      ],
      gitNote:
        "Saving text in the editor, creating the MR, and assigning reviewers in GitLab don't require a Git command.",
      result:
        'The branch with the new intents/clear-result/intent.md is pushed and the analyst has opened the MR; the earlier intent is kept. The request is created: comments, approval, merge and the main update are in the next section.',
      trouble:
        'If the meaning changes after the comments, send the change back to the product owner and repeat the round.',
      advanced:
        '<p>Branch and request commands. Run them from the analyst’s working copy; pick one way per action. Boundary: request created → approved → merged → main updated.</p><ol>' +
        "<li>In GitLab: open the project from the “Markdown, Git, and GitLab” preparation, or the one the organizer gave you. Check main and the source project. If you work through a fork, also check the MR's target project. The analyst pushes the branch and creates the MR under their own account. The product owner is a separate reviewer with the Developer role. In this step, the product owner doesn't create the MR or add commits. Otherwise GitLab won't let them approve the request, because self-approval is blocked and so is approval by commit authors. The organizer checks in advance that Approve is available and that these restrictions are on.<br>In the terminal: check the URL of the analyst's working copy:<pre><code>git remote -v</code></pre>You should see the URL of the selected project. If it doesn't match, open the correct copy.</li>" +
        '<li>In VS Code: open Source Control. Until you copy the document, the list of changes is empty.<br>In the terminal: check that the working copy is clean:<pre><code>git status --short</code></pre>The output should be empty. If there are edits, save them in your earlier branch from the Git preparation, or ask the organizer for a clean copy.</li>' +
        '<li>In VS Code: click the branch name in the status bar and select main.<br>In the terminal: switch to main:<pre><code>git switch main</code></pre>The current branch is main. If there is no main branch, ask the organizer which branch to start from.</li>' +
        "<li>In VS Code: Source Control → … → Pull updates the current main. If the histories have diverged, ask the organizer for help.<br>In the terminal: pull main without creating a merge commit:<pre><code>git pull --ff-only</code></pre>You should see fast-forward or Already up to date. If you get an error, don't create a branch until the organizer has checked the starting version.</li>" +
        "<li>In VS Code: branch name → Create new branch → intent/clear-result. Before you create it, make sure the name isn't already taken.<br>In the terminal: create the branch:<pre><code>git switch -c intent/clear-result</code></pre>You should see a message about the new branch intent/clear-result. Don't overwrite an existing branch. Agree on a different name instead.</li>" +
        '<li>In VS Code: in Explorer, create a separate folder named intents/clear-result and save your document from steps 1–3 in it as intent.md. The status is still “draft”. This path is different from the CSV intent in the Git preparation, and that earlier document stays as it is. If the new path is already taken, agree on a different name with the organizer and use it in every command in this exercise.</li>' +
        "<li>In VS Code: Source Control shows the new intents/clear-result/intent.md.<br>In the terminal: check the new path:<pre><code>git status --short --untracked-files=all</code></pre>You should see only ?? intents/clear-result/intent.md. If you see M next to the earlier intent, check where you saved the file. Don't add changes that aren't part of this task.</li>" +
        "<li>In VS Code: in Source Control, click + next to intents/clear-result/intent.md only.<br>In the terminal: add only the new document:<pre><code>git add intents/clear-result/intent.md</code></pre>The file moves to Staged Changes. A plain git diff doesn't show untracked files.</li>" +
        '<li>In VS Code: open the file in Staged Changes and check all of the text.<br>In the terminal: check the staged change:<pre><code>git diff --cached -- intents/clear-result/intent.md</code></pre>You should see a new file with the intent text. The original CSV document is unchanged.</li>' +
        '<li>In VS Code: enter the message “Add boundaries and plan” and click Commit.<br>In the terminal: commit the version:<pre><code>git commit -m "Add boundaries and plan"</code></pre>You should see a commit with one new file.</li>' +
        '<li>In VS Code: click Publish Branch.<br>In the terminal: push the branch:<pre><code>git push -u origin intent/clear-result</code></pre>The branch is published and upstream is set. The branch appears in GitLab under Repository → Branches.</li>' +
        '<li>In GitLab: the analyst creates an MR from intent/clear-result into main, assigns Reviewer — the tech lead, and invites the product owner and the analyst. If you work through a fork, check both projects; in GitHub this kind of request is called a Pull Request. No Git command is needed.</li>' +
        '</ol>',
      figure: {
        html: intentFigure({
          id: 'i4-fig',
          title: 'How intent.md gets to approval',
          desc: 'The analyst created the request from branch intent/clear-result into main; it is approved after the comments and one approval from the product owner, merged under the project rules; then main is updated on the computer.',
          caption:
            'Acceptance boundary: request created → approved → merged → main updated. The approval is tied to the latest commit; after a new change it is requested again.',
          arrows: true,
          rows: [
            [
              {
                title: 'Request created',
                lines: ['branch intent/clear-result', 'the analyst opened the MR'],
              },
              { title: 'Approved', lines: ['comments closed', 'owner’s approval'] },
              { title: 'Merged', lines: ['a separate action', 'under the project rules'] },
              { title: 'main updated', lines: ['Pull after Merge', 'in the working copy'] },
            ],
          ],
        }),
      },
      links: [
        ['Branch, MR, and approval in GitLab', 'p2-git.html'],
        ['How to do a review in GitLab', 'https://docs.gitlab.com/tutorials/reviews/'],
      ],
      example: {
        label: 'Who does what in course step 4, “Review and approval”',
        content:
          'Writes the meaning: product owner\nTechnical MR author: analyst under their own account\nReviews in comments: tech lead and analyst\nApproves: product owner, not the MR author, one approval',
      },
      nextUse: { href: '#step-04' },
    },
    ...acceptanceSteps,
  ],
};
