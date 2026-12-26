# Step kits

Starting kits of the practice steps live here. Each kit used to be a repository of its own; now they are
folders of one course repository, together with their history. The step texts of the course are on the
[course site](https://apolenkov.github.io/ai-pdlc-learning-site/).

| Folder                 | Course step                               | Former repository (archived)                                                                                | Own checks                               |
| ---------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `stage-1`              | Step 1. Requirements in Git               | [ai-pdlc-learning-stage-1](https://github.com/apolenkov/ai-pdlc-learning-stage-1)                           | `.github/scripts`: `npm run check`       |
| `stage-2`              | Step 2. Review and agree (late start)     | [ai-pdlc-learning-stage-2](https://github.com/apolenkov/ai-pdlc-learning-stage-2)                           | `scripts`: `npm run check`               |
| `stage-3`              | Step 3. A change in OpenSpec (late start) | [ai-pdlc-learning-stage-3](https://github.com/apolenkov/ai-pdlc-learning-stage-3)                           | `npm run check`, `npm run test:e2e`      |
| `stage-4-requirements` | Steps 4–5. Product requirements (Store)   | [ai-pdlc-learning-stage-4-requirements](https://github.com/apolenkov/ai-pdlc-learning-stage-4-requirements) | `npm run check`                          |
| `stage-4-code`         | Development practicum                     | [ai-pdlc-learning-stage-4-code](https://github.com/apolenkov/ai-pdlc-learning-stage-4-code)                 | `npm run check:code`, `npm run test:e2e` |
| `git-markdown-intent`  | Preparation "Markdown, Git, GitLab"       | [ai-pdlc-learning-git-markdown-intent](https://github.com/apolenkov/ai-pdlc-learning-git-markdown-intent)   | `scripts`: `npm test`                    |

## History and commit hashes

Each kit was merged in with `git subtree add` unchanged: the commits stayed the same, with the same hashes.
The course guides (`git switch -c … b8012b57…`), the lock and pin files (`services.lock.yaml`, `IMPORT_BASE_SHA`,
`PLANNING_SHA`, `SERVICE_SHA`) and the sample links refer to them. That is why commits are not rewritten and
the history is not compressed: the merge into the main branch is an ordinary merge commit, not squash and not
rebase.

## Get a kit as a separate repository

<!-- Keeps the old section address from the Russian README: the kit READMEs still link to this anchor. -->

<a id="получите-комплект-отдельным-репозиторием"></a>

A fork of the whole course repository is not needed and does not fit: it would carry the site, the videos and
all the other kits. A kit is exported as one folder together with its history. The organizer does this once and
gives the learners the project address; the learner then works in their own fork of that project, as the guide
describes.

```sh
git clone https://github.com/apolenkov/ai-pdlc-learning-site.git
cd ai-pdlc-learning-site
git subtree split --prefix=stages/stage-1 --branch stage-1-export
# An empty project without a README: GitLab (New project → Create blank project) or GitHub (New repository).
git push <empty-project-address> stage-1-export:main
```

Replace `stage-1` with the name of the folder you need. Keep the name of the new project as before —
`ai-pdlc-learning-<folder>`: the guides, the example commands and the kit scripts (for example, the search for
the sibling folder `ai-pdlc-learning-stage-4-code`) expect exactly that name.

Export check: the new project has the commit that the guide names.

```sh
git cat-file -e b8012b57b8c2030addb367a8434d31f4cf731cca^{commit} && echo "the step 1 starting commit is in place"
```

The starting commit hashes of the steps are in the guides: step 1 `b8012b57…`, step 2 `1a9e2a61…`,
step 3 `17d105dc…`. Working without the history (only the files of the folder) does not fit the route: a
learner starts from the commit named by hash.

## Example branches

<!-- Keeps the old section address from the Russian README: the kit READMEs still link to this anchor. -->

<a id="ветки-примера"></a>

The branches of the worked examples did not make it into the main branch; they stayed in the archived
repositories. Do not delete those repositories: the checks and the steps of the course depend on the branches.
To get the branches into your export (the hashes are the same):

```sh
# in the exported repository of step 1: the four worked-example branches
git fetch https://github.com/apolenkov/ai-pdlc-learning-stage-1 'refs/heads/course/example/*:refs/heads/course/example/*'
# in the exported requirements repository: the learning base of steps 4–5
git fetch https://github.com/apolenkov/ai-pdlc-learning-stage-4-requirements 'refs/heads/course/example/*:refs/heads/course/example/*'
# in the exported preparation repository: the exercise branch
git fetch https://github.com/apolenkov/ai-pdlc-learning-git-markdown-intent refs/heads/example/limit-rows:refs/heads/example/limit-rows
```

The checks that need these branches: `stage-1` takes the pinned commits of the branches in `check-course.ts`
(in [stages.yml](../.github/workflows/stages.yml) they are loaded from an archive before the check);
`git-markdown-intent` compares `main` with `example/limit-rows` in `check-example.ts`, and
[stages.yml](../.github/workflows/stages.yml) does not run that comparison: there only the folder's own
checks run.

## Checks

In this repository the kit checks run in one workflow,
[stages.yml](../.github/workflows/stages.yml): one matrix row per folder with a `package.json`. On GitHub it is
disabled; enable it before running: `gh workflow enable stages.yml`. The site checks (`checks.yml`) do not read
the `stages/` folders: each kit has its own rules for code, file names and checks. The test
`scripts/gates/repository/stages-ci.test.ts` fails when a new folder with a `package.json` does not reach the
matrix.

The `.github/workflows` folders inside the kits do not run in this repository: GitHub reads only the root
folder. They stay so that an exported kit can check itself.

Locally: enter the kit folder and run the commands from the table above.

## What stays in the archived repositories

Example branches (`course/example/*`, `example/limit-rows`), tags and releases with the demonstration GIFs,
open pull requests. New edits are made here, in `stages/`.
