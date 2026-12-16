# Step 1: requirements in Git

This repository is step 1 of a course on requirements work with AI agents ([course site](https://apolenkov.github.io/ai-pdlc-learning-site/) with a language switch: English, Russian, Hebrew). The exercise and the learner instructions in this repository are in Russian ([README.md](README.md)); this page is an English overview.

## What a learner does

```text
request-and-answers.md       intents/                     specification.md
customer request      --->   intent: why, for whom  --->  rules and scenarios
                                                                |
                                                                v
step 1: personal branch course/<login>/stage-1-error-result, published
                                                                |
                                                                v
step 2: next branch from step 1, review and approval in a PR (docs/step-2-review.md)
                                                                |
                                                                v
step 3: the same requirements as an OpenSpec change (docs/step-3-openspec.md)
```

1. Fork the repository with **Copy the main branch only** unchecked, so the example branches come along, and create a personal branch.
2. Read the customer request and the answers, then write an intent from [intent-template.md](intent-template.md).
3. Add the missing rule and a fifth scenario to [specification.md](specification.md): after an input error the previous result is cleared.
4. Publish the branch and link it in the learning task. An AI agent may help to check the work: [ai/request.md](ai/request.md) is a ready message for an agent in read-only mode, and [AGENTS.md](AGENTS.md) holds the rules for agents.

The `course/example/*` branches hold one worked answer for steps 1–3; the table in [README.md](README.md#разобранный-пример) lists what each branch shows.

## What is checked

There is no application here. A TypeScript check that Node.js runs directly, with no runtime dependencies, verifies in CI on manual dispatch (`gh workflow run check.yml`) that:

- `main` holds the unsolved exercise: four scenarios and an open question;
- each example branch, read at the commit pinned in [example-branches.json](.github/scripts/example-branches.json), has the files the README table names; steps 1 and 2 hold their scenarios and rules, and the step 3 changes carry every step 2 scenario with no task marked done;
- relative links and anchors resolve; this part is done by [lychee](https://github.com/lycheeverse/lychee), not by the TypeScript check. External links and the example branch heads are checked by a separate manual `links` workflow (`gh workflow run links.yml`), not on pull requests or on push.

Details, in Russian: [docs/repository-check.md](docs/repository-check.md).

## How it was made

The author merges the pull requests; some commits credit AI agents (Claude, Devin) as co-authors with `Co-Authored-By`. Counts, dates and recorded decisions, in Russian: [docs/how-it-was-made.md](docs/how-it-was-made.md).

History before 2026-11-23, when this repository was created, was transferred from the author's earlier private repository.

## License and security

Course text and the check: [MIT](LICENSE). OpenSpec skills in `.agents/skills`: MIT, Fission AI, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). To report a vulnerability, see [SECURITY.md](SECURITY.md).
