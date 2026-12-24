import type { GuideId } from '../../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../../course-names.json' with { type: 'json' };
import { courseStepLabel } from '../../content/references.ts';

export const beginnerGlossaries: Record<GuideId, [string, string][]> = {
  observation: [
    [
      'observation.md',
      'an observation record in the change folder: outcome from the intent, measure, source, baseline value, target, what was observed, decision, and new intent',
    ],
    [
      'SLI',
      'service level indicator, a precisely defined quantitative measure of an aspect of the service level, for example an error rate',
    ],
    [
      'Metric',
      'a measurement of a service captured at runtime; according to OpenTelemetry documentation it has a name, kind, and unit',
    ],
  ],
  release: [
    [
      'release.md',
      'a release record in the change folder: version and full SHA, environment, checks before and after release, rollback condition, and a tested way to roll back',
    ],
    [
      'SemVer',
      'version format MAJOR.MINOR.PATCH: MAJOR — incompatible changes, MINOR — new features with backward compatibility, PATCH — fixes with backward compatibility',
    ],
    [
      'annotated tag',
      'a Git tag with author, date, and message; according to Git documentation such tags are meant for releases',
    ],
  ],
  testing: [
    [
      'verification.md',
      'a verification plan in the change folder: requirement, condition, data, expected result, where it is checked, and the outcome at the revision',
    ],
    ['Revision', 'commit hash; the check outcome refers only to the named revision'],
    [
      'Intentional code error',
      'the code is temporarily broken with one edit, the test failure is observed, and the erroneous edit is reverted; if the test does not fail, there is no automated test — the behavior is checked manually',
    ],
  ],
  architecture: [
    [
      'ADR',
      'a short architectural decision record: title, status, context, decision, and consequences',
    ],
    [
      'design.md',
      'an OpenSpec document on how to build the change: context, goals, decisions, risks, plan, and open questions',
    ],
    [
      'Selection criterion',
      'a property used to compare options: security, data locality, complexity, verifiability',
    ],
  ],
  delivery: [
    [
      'Store (requirements store)',
      'the OpenSpec requirements folder referenced by the store: line in the code’s config.yaml; it is not a third repository',
    ],
    ['Fork', 'your copy of the repository on the server'],
    ['Remote fork', 'an additional address of the personal code fork, used for pushing'],
    ['Main', 'the main branch of your fork'],
    ['Archive', 'transfer of the accepted diff into the main spec using OpenSpec tools'],
  ],
  '4-team': [
    [
      'Metarepository',
      'the product repository with context, Intents and links to service code; requirements are in Store (in the course example they are together)',
    ],
    [
      'Store (requirements store)',
      "the OpenSpec requirements folder that the line points to <code>store:</code> in the code's config.yaml; this is not a third repository",
    ],
    [
      'Maintainer',
      'a GitLab role with permission to merge into a protected branch; in the team, the tech lead holds it',
    ],
    [
      'Merge request template',
      'the Default.md file that GitLab inserts into the description of a new merge request',
    ],
  ],
  '4-new': [
    [
      'Archive',
      'transfer of the accepted change into the main spec using OpenSpec after implementation',
    ],
    ['Environment', 'context, rules, and folders for working with the model'],
    [
      'Intent (intent.md)',
      'what is needed and why, using the template: a header (initiator, decision owner, status, source) and five parts — Problem, Outcome, Boundaries, Success Measures, and Open Questions',
    ],
    ['ADDED', 'new requirements of the first change'],
    ['Capability', 'product behavior with its own spec'],
    [
      'Main specification',
      'accepted requirements transferred using OpenSpec after implementation and archiving',
    ],
  ],
  '4-legacy': [
    ['baseline-current-state', 'the first change, which describes the current state'],
    ['Legacy', 'a working product with requirements in old documents'],
    ['Current state', 'the observed product behavior before any new changes'],
    ['ADDED', 'new requirements in the first change'],
    ['Component', 'a part of the product with its own spec folder'],
    ['Archive', 'moving the accepted change into the main spec with OpenSpec during development'],
  ],
  '0': [
    [courseNames.lifecycleName, 'product lifecycle; this course focuses on requirements analysis'],
    ['Specification', 'how the system should behave'],
    [
      'Tech lead',
      "the team's lead developer: checks feasibility and merges the MR/PR after approval",
    ],
    [
      'Metarepository',
      "the product's shared repository: context, Intents, rules for the model, and links to services. In the course example, it also holds the requirements (openspec/); in the production model, requirements are kept in a separate repository (Store)",
    ],
    [
      'Course practice',
      `from step ${courseStepLabel('1')} to step ${courseStepLabel('5')}, then one of two branches: 6a or 6b. The Implementation stage, the “Development workshop” course, is taken separately, after the analysis course`,
    ],
    [
      'Intent (intent.md)',
      'what is needed and why: Problem, Outcome, Boundaries, Success Measures, and Open Questions; in the course on Intent and plan, this file is called the Intent record',
    ],
    ['Analysis', 'clarifying the request and the expected outcome'],
    ['Review', 'peer review of the requirements before acceptance'],
    [
      'Approval',
      'confirmation from the product owner on the latest version; reviewer comments do not count as approval',
    ],
    ['Markdown', 'plain text with markup that both a human and a model can read'],
    ['Git', 'a system that stores file versions and shows what has changed'],
    ['Repository', 'where files and their change history are stored'],
    [
      'Model',
      'an artificial intelligence program; it works with the sources available to it, and a human verifies the result',
    ],
  ],
  '0a': [
    [
      'Markdown',
      'plain text with formatting marks; both a person and a connected model can read it',
    ],
    ['Git', 'a version control system for files: it shows what changed and why'],
    ['Repository', 'the place where working files and the history of their changes are stored'],
    ['Init', 'enabling Git for the new folder'],
    ['Stage', 'choosing edits for the next version'],
    ['Commit', 'recording the selected version in Git history'],
    ['Diff', 'a comparison of two versions of the text'],
    ['Branch', 'a separate line of work on the same document'],
  ],
  i1: [
    [
      'intent.md',
      'intent record: one short document per request; the analysis course calls this file the Intent',
    ],
    ['Metric', 'the number that shows the impact'],
    ['“Before” value', 'the number today'],
    ['Check date', 'the date when we review the result'],
  ],
  i2: [
    ['Boundary', 'the line that separates the work from what we leave untouched'],
    ['Constraint', 'a rule or limit we account for in advance'],
    ['Open question', 'something still unknown that affects the decision'],
    ['Addressee', 'the person who knows the answer'],
  ],
  i3: [
    ['Change plan', 'a list of the standalone changes that make up the result'],
    ['Risk', 'an event that keeps you from achieving the impact'],
    ['Fallback', 'what we do if the risk materializes'],
    ['OpenSpec', 'a way to manage requirements as separate changes'],
  ],
  i4: [
    ['Linter', "an automated check of a document's form"],
    ['Reviewer', 'a person who reads the document and checks its meaning'],
    ['Branch', 'a separate line of edits'],
    ['Commit', 'records a version'],
    ['Push', 'sends a version to the project'],
    ['Merge request (MR)', 'a request to accept a branch into the shared version'],
    ['Commit hash', 'a version identifier made of letters and digits'],
    [
      'Approval',
      'confirmation from the product owner on the latest version; reviewer comments do not count as approval',
    ],
  ],
  '1': [
    ['Branch', 'a separate line of changes'],
    ['Commit', 'a saved set of changes'],
    [
      'Merge Request (MR)',
      'a proposal to merge the branch into main: this is where the version is reviewed and the decision recorded; the merge happens after approval',
    ],
    ['Review', 'review by another person'],
  ],
  '2': [
    ['Branch', 'a separate line of changes'],
    ['Commit', 'a saved set of changes'],
    [
      'Merge Request (MR)',
      'a proposal to merge the branch into main: this is where the version is reviewed and the decision recorded; the merge happens after approval',
    ],
    ['Review', 'review by another person'],
  ],
  '3': [
    ['Branch', 'its own track for edits'],
    ['Saved version', 'a set of edits saved with the Commit button'],
    ['Merge request', 'a request to review and accept the changes'],
    [
      'Approval',
      'confirmation from the product owner on the latest version; reviewer comments do not count as approval',
    ],
    ['OpenSpec', 'the format of requirements and change history'],
    [
      'Change',
      'the proposal, the requirements delta (what changes), and the plan; design.md — when the criteria apply',
    ],
  ],
  '3-star': [
    ['planning-provenance', 'a file with a provenance record: where the planned changes came from'],
    ['delta', 'a description of the requirements change (what to add, change or remove)'],
    ['bootstrap', 'environment setup with a single command: folders, storage, checks'],
    ['Snapshot', 'a read-only copy of the state'],
    ['Branch', 'a separate line of changes'],
    ['Commit', 'a saved set of changes'],
    [
      'Merge Request (MR)',
      'a proposal to merge the branch into main: this is where the version is reviewed and the decision recorded; the merge happens after approval',
    ],
    ['Review', 'review by another person'],
    ['OpenSpec', 'requirements and their change history'],
    ['Change', 'the plan for a single change: proposal, specs, design and tasks'],
    [
      'Store',
      'the OpenSpec requirements folder referenced by the store: line in the code’s config.yaml; it is not a third repository',
    ],
    [
      'Pinned service version (service pin)',
      'the service code version in services.lock.yaml that the requirements are based on',
    ],
    [
      'Inventory',
      'an inventory of what is already in the store and which changes in it are active',
    ],
  ],
  sdd: [
    [
      'Analysis standard',
      'a set of rules: where to store knowledge, who reviews it and how the process builds up',
    ],
    ['Metarepository', 'a shared product repository with links to services'],
    ['SDD', 'Specification-Driven Development: a testable requirement first, then implementation'],
    ['OpenSpec', 'a format for storing requirements and changes'],
    ['Change', 'a separate folder with the proposal, the requirements delta and the plan'],
    ['Current requirements', 'what is already in effect, in the main specs'],
    ['Scenario', 'a testable example: data, action, expected result'],
    [
      'Form check',
      'a check of document structure with OpenSpec tools; review checks the meaning against the <a href="s2-review.html#acceptance-rule">acceptance rule</a>',
    ],
  ],
};
