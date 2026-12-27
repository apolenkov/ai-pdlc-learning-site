import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../course-names.json' with { type: 'json' };
import { releaseFigureHtml } from './stage-release-figure.ts';

const releaseExample = `# Release: limit-credit-amount

Learning example: events are fictional. The learning example has no real release environment; the learning environment is a local service run after npm run dev.
Example subject: the limit-credit-amount release passed the post-release check without deviations.
Example question: which fields prove the release passed, and that the way back was tested before release?
Decision basis: the accepted requirement, not a model answer or code.
Version: 1.4.0 as SemVer (MAJOR.MINOR.PATCH).
Commit: 4f2c9a1b0e5d4c3a2f1e0d9c8b7a6f5e4d3c2b1a.
Environment: learning — local service run after npm run dev.
Before release: [verification.md](verification.md) — amount boundaries and invalid input passed at this commit; the bank system failure stays an open question.
After release: in the learning environment 10 000 and 100 000 000 ₽ are calculated, 9 999 and 100 000 001 ₽ give an error and “—”, clearing results works; no deviations.
Record draft: AI from the product owner’s facts and the template.
Decision made by: the product owner of “Credit calculator”.
Return condition: if after release at least one scenario from verification.md fails — invalid input calculates instead of an error and “—”, or a result is lost.
Way back tested before release: git tag -a v1.4.0 -m "limit-credit-amount 1.4.0"; in a temporary copy git revert --no-edit 4f2c9a1b0e5d4c3a2f1e0d9c8b7a6f5e4d3c2b1a; npm ci; npm run check and npm run dev returned the previous behavior.
Decision: continue the release.`;

const releaseTemplate = `# Release: limit-credit-amount

Learning example: events are fictional. The learning example has no real release environment; the learning environment is <name the learning environment in words>.
Task question: what to do if after release on 9 999 ₽ the previous payment remained instead of an error and “—” — continue the release or go back?
Decision basis: <which accepted requirement supports the decision>.
Version: <SemVer version: MAJOR.MINOR.PATCH>.
Commit: <full SHA from git rev-parse HEAD>.
Environment: <learning environment in words>.
Before release: [verification.md](verification.md) — <which checks passed at this commit>.
After release: <what was checked in the learning environment after release and the result>.
Record draft: <who prepared the draft and from which facts; or “no draft”>.
Decision made by: <a person: role and name>.
Return condition: <observed deviation that makes us return>.
Way back tested before release: <commands and what they showed>.
Decision: <continue the release | stop and go back>.`;

export const stage: LearnerGuide = {
  title: courseNames.guides.release.title,
  summary:
    'You will decide from the accepted requirement whether to continue the limit-credit-amount release or stop it and go back, and record the decision in release.md.',
  output:
    'File openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/release.md: what was released and checked, the return condition and tested way back, who decided, and the decision: continue the release or stop and go back.',
  learning: [
    'Set a return condition before the release.',
    'Decide by the requirement whether to continue or go back.',
  ],
  application:
    'Before your next release, write one return condition you can observe, try the way back, and name who decides.',
  check: [
    {
      id: 'release-fields',
      text: 'Does release.md record the SemVer version, the full SHA of this release, and the environment in words?',
    },
    {
      id: 'verification-link-commit',
      text: 'Does the link point to your own verification.md from the “Testing and evidence” lesson, and are the pre-release checks tied to the commit?',
    },
    {
      id: 'return-path-tested',
      text: 'Is the return condition an observed deviation, and is the way back (git tag, git revert, npm ci, npm run check, npm run dev) tested before release and recorded?',
    },
    {
      id: 'post-release-decision',
      text: 'Are the post-release check, the basis from the accepted requirement, and the decision to continue the release or stop and go back recorded; did a person make it?',
    },
    {
      id: 'learning-environment-named',
      text: 'Is the learning environment named in words, and are the real release environment and fictional events marked as learning?',
    },
  ],
  checkAnswer:
    '<p><strong>Worked answer.</strong> In the task, after release on 9 999 ₽ the previous payment remained instead of an error and “—”: this violates the accepted requirement, so the return condition triggers. The decision is to stop and go back to the previous version.</p><p>The way back was tested before release. The tag is on this release commit. In a temporary copy <code>git revert --no-edit &lt;FULL_SHA&gt;</code> cancels it with a new commit. Install dependencies with <code>npm ci</code>. Then <code>npm run check</code> and <code>npm run dev</code> show the previous behavior.</p><p>A person makes the decision; the model prepares only a draft record. The fix ships as a new SemVer version: the contents of a released version are not changed.</p>',
  tools: ['VS Code', 'Git', 'Node.js 26 LTS', 'OpenSpec CLI', 'Markdown'],
  roles: [
    'The product owner decides on release and return; the analyst confirms results against the requirement; the developer builds, runs, and tests the way back.',
    'At your option, the model (AI) prepares only a draft from your facts and the template and does not change files without your command; a person confirms the release and return.',
  ],
  corporate: 'OpenSpec validate accepts release.md in the archive.',
  workaround:
    'If code or verification.md is unavailable, fill in the template from the facts and mark unverified items.',
  steps: [
    {
      title: 'Release record in release.md',
      why: 'It is Friday evening, the release is out, and 9 999 ₽ shows the previous payment. With no return condition and no tried way back, the team argues instead of acting.',
      actionHeadings: { 1: 'Your task' },
      exampleBeforeTask: true,
      links: [
        ['Semantic Versioning: specification 2.0.0', 'https://semver.org/'],
        ['Git: git tag', 'https://git-scm.com/docs/git-tag'],
        ['Git: git revert', 'https://git-scm.com/docs/git-revert'],
      ],
      actions: [
        'Use the date from the archive folder name for YYYY-MM-DD. Open the accepted change: <code>openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/specs/credit-calculator/spec.md</code>, <code>tasks.md</code> and your <code>verification.md</code> from the “Testing and evidence” lesson. Requirements are in <a href="examples/credit-calculator-intents/intent-2-credit-limit.html">intent “Amount limit from the bank system”</a> (<a href="examples/credit-calculator-intents/intent-2-credit-limit.md" download>Download .md</a>). Open your <code>release.md</code> in the change folder: keep what is already written and add the missing lines from the template; if the file does not exist, create it from the template. Do not change other files or the code.',
        'Before release, choose the version by SemVer: MAJOR — incompatible changes, MINOR — new features with backward compatibility, PATCH — fixes with backward compatibility. Take the full SHA of the release from <code>git rev-parse HEAD</code>. Test the way back in a copy with history:<pre><code>git clone &lt;code folder&gt; &lt;temporary folder&gt;</code></pre>Then:<pre><code>cd &lt;temporary folder&gt;</code></pre>Tag:<pre><code>git tag -a v&lt;version&gt; -m "limit-credit-amount &lt;version&gt;"</code></pre>Choose one command. For a regular commit:<pre><code>git revert --no-edit &lt;FULL_SHA&gt;</code></pre>For a merge commit (an MR merged into the code base branch):<pre><code>git revert --no-edit -m 1 &lt;FULL_SHA&gt;</code></pre>After revert, install dependencies:<pre><code>npm ci</code></pre>Build and run from the workshop:<pre><code>npm run check</code></pre><pre><code>npm run dev</code></pre>Check the previous behavior and stop <code>npm run dev</code> before the next step. Write the commands, output, and result into <code>release.md</code>.',
        'Write into <code>release.md</code> the version, full SHA, learning environment in words, and a link to <code>verification.md</code> relative to <code>release.md</code>, pre-release checks at this commit, the rehearsal result and the return condition — the observed deviation that makes you go back. The learning events are fictional; there is no real release environment. You do not have to use the model (AI): it prepares only a draft from your facts and the template; a person decides, and without your command the model does not change files.',
        'Task question: what to do if after release on 9 999 ₽ the previous payment remained instead of an error and “—” — continue the release or go back? Check the observation against the accepted requirement and decide: continue the release or stop and go back. The diagram and example cover another release; do not copy their lines into your file. Write into <code>release.md</code> the post-release check, the basis from the requirement, and who decided what.',
        'Check the record form in OpenSpec:<pre><code>npm exec openspec -- validate --all --strict --no-interactive --store sdd-credit-calculator-product-meta</code></pre>Expected: the summary line shows <code>0 failed</code>; the command checks form, not whether the release decision is right.',
      ],
      example: {
        label: 'Example · release.md for a successful release (learning)',
        i18nPre: 'template',
        content: releaseExample,
      },
      examples: [
        {
          label: 'Template · release.md (complete your file)',
          i18nPre: 'template',
          content: releaseTemplate,
        },
      ],
      result:
        'In <code>openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/release.md</code> a person’s decision and a tested way back are recorded.',
      trouble:
        'If a deviation is found after release, do not bend the return condition to fit the earlier decision: check against the requirement and the tested way back.',
      advanced: null,
      figure: { html: releaseFigureHtml },
      nextUse: { href: 'o1-observation.html', label: 'Observing the outcome' },
    },
  ],
};
