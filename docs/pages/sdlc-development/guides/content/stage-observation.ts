import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';
import courseNames from '../../course-names.json' with { type: 'json' };
import { observationFigureHtml } from './stage-observation-figure.ts';

const observationExample = `# Observation: limit-credit-amount

Learning example: events and numbers are fictional. The learning example has no real release environment; the learning environment is a local service run after npm run dev.
Example subject: the measure “how many calculations for out-of-bound amounts show a payment”.
Example question: what did the first post-release check show, and what decision follows from it?
The template and task cover another measure of the same intent; do not copy the example lines into your file.
Record basis: the outcome and measure are taken from the stage 01 intent, not from a model answer or code.
Release: release.md — version 1.4.0, decision: continue the release.
Outcome from the intent: an amount outside the boundaries 10 000–100 000 000 ₽ — an error and “—” instead of every result.
Measure: how many calculations for out-of-bound amounts show a payment.
Where the number comes from: the anonymized event log of the learning service, the “calculation” event.
Baseline value: absent in the intent — gap; obtain it: take the same measure for 14 days before release from the log (learning rule).
Target: 0 calculations with a payment for out-of-bound amounts.
When we look: 14 days after release, 01.07.2027 (learning date, fictional).
Who looks: the product owner of “Credit calculator”.
What we saw: 3 of 40 calculations with an out-of-bound amount showed a payment (learning numbers, fictional), all three in the first hour after release.
Another explanation: some clients still had the old page in cache; check: compare the build version in the log event and open the page with a cleared cache.
Check result: all three came from the previous build, so the return condition in release.md is not met.
Record draft: AI from your facts and the template.
Decision made by: the product owner of “Credit calculator”.
Decision: improve.
New intent: update the old page for clients so a new calculation opens without a manual cache reset; see observation.md.`;

const observationTemplate = `# Observation: limit-credit-amount

Learning example: events are fictional. The learning example has no real release environment; the learning environment is <name the learning environment in words>.
Task subject: the measure “how many calculations with an in-range amount show an error”.
Task question: what do errors at 10 000 ₽ in calculations with an in-range amount mean, and what decision should be made: keep, improve, or roll back?
Task data (learning, fictional): over 14 days after release, 5 of 240 calculations with an in-range amount showed an error, all 5 — for 10 000 ₽.
The diagram and example cover another measure of the same intent — how many calculations for out-of-bound amounts show a payment; do not copy their lines into your file.
Record basis: <where the outcome and measure come from: the stage 01 intent, a model answer, or code>.
Outcome from the intent: <what outcome the intent promised>.
Measure: <what we measure>.
Where the number comes from: <anonymized data source and how the number is obtained from it>.
Baseline value: <the number from the intent; if there is no number — what to record and how to obtain it>.
Target: <the value we are aiming for>.
When we look: <date or review period>.
Who looks: <a person: role and name>.
What we saw: <the number over the period and what it means against the target>.
Another explanation: <what other cause could have changed the number>; check: <how to check>.
Record draft: <who prepared the draft: a person or AI from your facts and the template>.
Decision made by: <a person: role and name>.
Decision: <keep | improve | roll back>.
New intent: <what next request follows from the observation and the link to observation.md>.`;

const taskQuestion =
  'Exercise question: what do the errors at 10,000 ₽ in calculations with an amount within the limits mean, and which decision should be made: keep, improve or roll back?';

export const stage: LearnerGuide = {
  title: courseNames.guides.observation.title,
  summary:
    'You will check whether the limit-credit-amount change produced the outcome promised by the intent, and decide what to do next: keep, improve, or roll back.',
  output:
    'File openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/observation.md: what the intent promised, what was observed, another explanation with a check, the decision and the new intent.',
  learning: [
    'Check the outcome the intent promised, not the release itself.',
    'Name another explanation and how to check it before deciding.',
  ],
  application:
    'For your own change, name the number that shows the promised outcome and when you will check it.',
  check: [
    {
      id: 'observation-facts-filled',
      text: 'In observation.md the placeholders are replaced with facts: outcome from the intent, measure, where the number comes from, baseline value, target, when and who looks?',
    },
    {
      id: 'baseline-not-invented',
      text: 'Is the baseline value not invented: if the intent has no number, is a gap recorded and the way to obtain it named?',
    },
    {
      id: 'other-explanation-named',
      text: 'Is your own other explanation of the deviation named in observation.md, and how to check it?',
    },
    {
      id: 'decision-and-owner',
      text: 'Is one of the words — keep, improve, or roll back — chosen, and is the person who made the decision named?',
    },
    { id: 'new-intent-named', text: 'Is a new intent named that follows from the decision?' },
  ],
  checkAnswer:
    '<p><strong>Worked answer.</strong> In the task the measure is how many calculations with an in-range amount show an error; the target is 0 errors. Data: 5 of 240 calculations with an in-range amount showed an error, all 5 — for 10 000 ₽ (learning numbers, fictional).</p><p>The boundary 10 000 ₽ is included by the accepted requirement, and “an in-range amount is calculated as before” is violated. Another explanation: the bank system may have raised the minimum limit; check — compare the limit in the bank system and the log.</p><p>If the limit is unchanged, the decision is to roll back the change: the included boundary is broken; the new intent is to fix the check of both boundaries. The “baseline” value is absent in the intent — this is a gap; the way is to take the error share for 14 days before release from the anonymized log. A person made the decision.</p>',
  tools: ['VS Code', 'Git', 'Node.js 26 LTS', 'OpenSpec CLI', 'Markdown'],
  roles: [
    'The product owner decides whether to keep the change, improve it, or roll it back, and accepts the new intent; the analyst and developer prepare anonymized data and a draft record.',
    'At your request, the model (AI) prepares only a draft record from your facts and the template and does not change files without your command.',
  ],
  corporate: 'OpenSpec validate accepts observation.md in the archive.',
  workaround:
    'If there is no access to the log, fill in the template from the facts and mark where to get the number and which gap remains.',
  steps: [
    {
      title: 'Observation in observation.md',
      why: 'The release passed. Two weeks later nobody knows whether clients still see a payment for an out-of-bound amount, although the intent promised to remove it.',
      actionHeadings: { 1: 'Your task' },
      exampleBeforeTask: true,
      links: [
        [
          'Google SRE: monitoring distributed systems',
          'https://sre.google/sre-book/monitoring-distributed-systems/',
        ],
        [
          'Google SRE: service level objectives and SLI',
          'https://sre.google/sre-book/service-level-objectives/',
        ],
        ['OpenTelemetry: metrics', 'https://opentelemetry.io/docs/concepts/signals/metrics/'],
      ],
      actions: [
        'Use the date from the archive folder name for YYYY-MM-DD. Open the accepted change: <code>openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/specs/credit-calculator/spec.md</code>, <code>tasks.md</code>, your <code>release.md</code> from the “Release decision” lesson with the decision “continue the release” or “stop and go back” and the intent “Amount limit from the bank system” (<a href="examples/credit-calculator-intents/intent-2-credit-limit.html">text</a>, <a href="examples/credit-calculator-intents/intent-2-credit-limit.md" download>Download .md</a>). Take the outcome and measure from the stage 01 intent (<a href="examples/intent-plan/intent-template.html">intent template</a>, <a href="examples/intent-plan/intent-template.md" download>Download .md</a>), not from a model answer or code. Open your <code>observation.md</code> in the change folder; keep what is already written and add the missing rows from the template. If the file does not exist, create it from the template. Do not change other files or the code.',
        'Fill in <code>observation.md</code> with the pre-decision fields: outcome from the intent, measure, where the number comes from, baseline value, target, when and who looks. Take the “baseline” value from the intent; if there is no number there, record a gap and name how to obtain it, do not invent the number. Personal data of clients are not collected for observation: use only anonymized numbers.',
        `${taskQuestion} The exercise data is in the template. Record what you saw and name at least one other explanation for the deviation and how to check it. Add a line with a link to release.md, and the check result if you ran the check. The diagram and the example analyze a different measure of the same intent; do not copy their rows into your file. The conclusion is not suggested: draw it from the data and the intent.`,
        'Decide for yourself from the data and the intent: keep, improve, or roll back; a person makes the decision. Record the decision and the new intent that follows from it. If the decision is to improve or roll back, write the new intent using the <a href="examples/intent-plan/intent-template.html">stage 01 template</a> and refer in it to <code>observation.md</code>.',
        'Check the record form in OpenSpec:<pre><code>npm exec openspec -- validate --all --strict --no-interactive --store sdd-credit-calculator-product-meta</code></pre>Expected: the summary line shows <code>0 failed</code>; the command checks form, not whether the conclusion is right.',
      ],
      example: {
        label: 'Example · observation.md (learning)',
        i18nPre: 'template',
        content: observationExample,
      },
      examples: [
        {
          label: 'Template · observation.md (complete your file)',
          i18nPre: 'template',
          content: observationTemplate,
        },
      ],
      result:
        'In <code>openspec/changes/archive/YYYY-MM-DD-limit-credit-amount/observation.md</code> the decision and the new intent are recorded.',
      trouble:
        'If the data do not confirm the target, do not bend the record to fit the decision: check the other explanation and leave the decision to a person.',
      advanced: null,
      figure: { html: observationFigureHtml },
      nextUse: { href: '../index.html#sdlc', label: 'Stage map' },
    },
  ],
};
