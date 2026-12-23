export interface GuideExample {
  label: string;
  content: string;
  i18nPre?: 'prompt' | 'template';
}
export interface LearnerScreenshot {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  crop?: { x: number; y: number; width: number; height: number };
  markers?: ScreenshotMarker[];
  previews?: { src: string; width: number }[];
}
interface LearnerMockupReviewer {
  role: string;
  state: 'approved' | 'pending' | 'stale' | 'bot';
  note?: string;
}
export interface LearnerMockup {
  kind:
    | 'github-review'
    | 'jira-issue'
    | 'handoff-checklist'
    | 'kilo-panel'
    | 'gitlab-fork'
    | 'gitlab-new-mr'
    | 'gitlab-review';
  title: string;
  caption: string;
  source?: string;
  base?: string;
  reviewers?: LearnerMockupReviewer[];
  status?: string;
  summary?: string;
  fields?: [string, string][];
  description?: string;
  items?: [string, string][];
  mode?: string;
  context?: string;
  model?: string;
  prompt?: string;
  reply?: string;
  footnote?: string;
}
/** Shown closed under a self-check item. Texts are trusted inline HTML authored with the course. */
type LearnerCheckAnswer = Readonly<{
  expected: string;
  reason: string;
  otherwise: string;
  /** Anchor of the step of the same lesson to go back to when the result differs. */
  section: string;
}>;
export type LearnerCheck = Readonly<{ id: string; text: string; answer?: LearnerCheckAnswer }>;
export interface LearnerStep {
  /** Stable published destination when a guide's teaching order changes. */
  anchor?: string;
  legacyAnchor?: string;
  /**
   * The switcher remembers the entry route. Route A uses the learner's previous result
   * and keeps the primary actions. Route B supplies a complete example in variantB.
   */
  entryMode?: {
    a: string;
    b: string;
    /** Actions serve both modes; B adds context and hides nothing. */ shared?: boolean;
  };
  /** Trusted static HTML of the complete B-variant block, shown when the learner picks B. */
  variantB?: string;
  title: string;
  why?: string;
  links: [label: string, href: string, downloadTitle?: string][];
  platformActions?: { gitlab: string[] };
  actions: string[];
  actionHeadings?: Record<number, string>;
  result: string;
  gitNote?: string;
  nextUse: { href: string; label?: string };
  trouble: string;
  advanced: string | null;
  screenshots?: LearnerScreenshot[];
  mockup?: LearnerMockup;
  /** Trusted static HTML of a rule other lessons link to; it stands right after the purpose of the step. */
  rule?: string;
  /** Trusted static HTML authored with the course, never user input. */
  figure?: { html: string };
  example?: GuideExample;
  /** The worked example stands before the actions, so the learner reads it before the task. */
  exampleBeforeTask?: true;
  examples?: GuideExample[];
  model?: { prompt: string; does: string; check: string[] };
}
export interface LearnerGuide {
  title: string;
  summary: string;
  /** A short "why" explanation before practice (HTML); rendered as a card at the top of the page. */
  rationale?: string;
  steps: LearnerStep[];
  output: string;
  check: LearnerCheck[];
  /** Worked answer to the self-check questions; rendered in a closed disclosure. */
  checkAnswer?: string;
  learning?: string[];
  application?: string;
  base?: string;
  tools?: string[];
  roles?: string[];
  corporate?: string;
  workaround?: string;
}
export type GuideId =
  | '0'
  | '0a'
  | '1'
  | '2'
  | '3'
  | '3-star'
  | '4-legacy'
  | '4-new'
  | '4-team'
  | 'delivery'
  | 'architecture'
  | 'testing'
  | 'release'
  | 'observation'
  | 'sdd'
  | 'i1'
  | 'i2'
  | 'i3'
  | 'i4';
export type LearnerGuides = Record<GuideId, LearnerGuide>;

export interface ScreenshotMarker {
  label: string;
  left: number;
  top: number;
  width: number;
  height: number;
}
export interface GuideContent {
  stages: LearnerGuides;
  prerequisites: Record<GuideId, string[]>;
  accessPreparation: Record<GuideId, string>;
  guideReferences: Record<string, [string, string, string][]>;
}
