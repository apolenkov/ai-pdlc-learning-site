type OverviewStep = {
  name: string;
  result: string;
  roles: string;
};

type OverviewLevel = {
  name: string;
  sign: string;
};

type OverviewRole = {
  term: string;
  explains: string;
};

type OverviewLink = {
  label: string;
  href: string;
};

export type CourseOverview = {
  title: string;
  stageLabel: string;
  intro: string[];
  before: string[];
  after: string[];
  steps: OverviewStep[];
  required: string[];
  recommended: string[];
  levels: OverviewLevel[];
  roles: OverviewRole[];
  rolesNote: string;
  boundary: string;
  links: OverviewLink[];
};

export const overview: CourseOverview = {
  title: 'Intent and plan',
  stageLabel: 'PDLC stage 1',
  intro: [
    'The “Intent and plan” stage separates intent from implementation: first a short record of the problem, the expected effect, what stays untouched, and the changes that make up the outcome; then a review and one approval.',
    'intent.md is the intent record file: one short document per request. It lives in Git next to the code. Git is a version control system: it remembers who changed the document and when, and which version was accepted.',
    'PDLC is the product lifecycle from idea to observation. The “Intent and plan” stage comes first: the accepted intent record, with its revision, becomes the input to the “Requirements Analysis” stage.',
  ],
  before: [
    'The request arrives by email with a ready-made solution: “add a ‘Clear’ button”.',
    'The effect is not stated as a number, and the boundaries are incomplete.',
    "A month later, the “we didn't ask for this” argument begins.",
  ],
  after: [
    "intent.md in Git: the problem in the user's words.",
    'An effect with a number and a review date: 42 requests a week today (a fictional training value), with a target of 25 requests a week (a fictional training value).',
    'The boundaries and the change plan are stated; there is one approval, from the product owner.',
  ],
  steps: [
    {
      name: 'Step 1 · Problem and outcome',
      result: 'The problem in the user’s words, and the effect with a number and a review date.',
      roles: 'written by the product owner · the analyst helps',
    },
    {
      name: 'Step 2 · Boundaries and questions',
      result:
        'Affected people and systems, exclusions and constraints are named; every question has an addressee, a source and a due date.',
      roles: 'written by the product owner · the analyst helps',
    },
    {
      name: 'Step 3 · Change plan',
      result:
        'The outcome is broken down into changes with the identifiers change-1…; risks with a fallback are named.',
      roles: 'written by the product owner · the analyst helps · the tech lead reviews in comments',
    },
    {
      name: 'Step 4 · Review and approval',
      result:
        'Two reviews are complete, one approval is recorded, and the handoff to analysis contains the revision.',
      roles: 'the tech lead and the analyst review in comments · the product owner approves',
    },
  ],
  required: [
    'Why change the process — why documents live in Git and are accepted through merge requests.',
    'Markdown, Git and GitLab: Markdown is a text format with markup, Git stores versions, and GitLab manages branches and merge requests.',
  ],
  recommended: [
    'SDD and OpenSpec — SDD (Specification-Driven Development) builds the work from a verifiable document to code; OpenSpec splits requirements into separate changes.',
    'Metarepository — the shared product folder: product boundaries, a glossary and working rules.',
  ],
  levels: [
    {
      name: 'Level 1 · Written down',
      sign: 'The intent is written in one intent.md: a problem without a ready-made solution, an effect with a number or a way to measure it, and boundaries stated directly. Retelling it in chats does not replace the record.',
    },
    {
      name: 'Level 2 · Verifiable',
      sign: 'Every line of the change plan has an outcome, a role, a dependency and a completion criterion; every risk has a fallback; the tech lead’s and analyst’s comments are resolved, and there is one approval — from the product owner.',
    },
    {
      name: 'Level 3 · In the repository with approval',
      sign: 'The edit came through a branch and a merge request, the comments are resolved, and there is one approval — from the product owner; the handoff to analysis is recorded with a revision. Completing the course means reaching this level; the “Observation” stage checks the effect after release.',
    },
  ],
  roles: [
    {
      term: 'Product owner',
      explains:
        'writes and approves the stage 1 intent record: the person responsible for the product knows the effect and the boundaries; in the analysis course the same role — the product owner — approves the specification; that is a different decision at a different stage.',
    },
  ],
  rolesNote:
    'The intent record covers the effect and the boundaries; the specification covers verifiable requirements.',
  boundary:
    'In real work, analysis receives a handoff record in a comment on the approved MR: a link, the full SHA, the document path and change-N. The accepted revision is not changed. The analysis course is a separate example: its preparation writes a separate intent from a short template instead of continuing your branch. Completing the example does not mean the handed-over change-N is done; step 4 of the intent course describes the handoff.',
  links: [
    { label: 'Step 1 · Problem and outcome', href: 'i1-effect.html' },
    { label: 'Step 2 · Boundaries and questions', href: 'i2-bounds.html' },
    { label: 'Step 3 · Change plan', href: 'i3-plan.html' },
    { label: 'Step 4 · Review and approval', href: 'i4-accept.html' },
    { label: 'Analysis course map', href: 'index.html' },
  ],
};
