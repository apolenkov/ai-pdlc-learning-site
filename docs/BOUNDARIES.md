# Publication boundaries

The owner's decision of 10.10.2026: all learning material is open — the course, guides, reference pages, examples
and media. Team material (password-protected pages), corporate skills, internal data and maps, and secrets stay
outside the course.

## What the repository holds

| Part                                 | Where it lives                                                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Guides, screenshots, examples        | `docs/pages/sdlc-development/guides/`                                                                           |
| README cover (the gif and its scene) | `docs/gif/`                                                                                                     |
| The calculator                       | `docs/pages/sdlc-development/examples/`                                                                         |
| The SDD presentation                 | `docs/pages/sdlc-development/analytics-process-sdd.html` and its parts                                          |
| Resources                            | `docs/pages/sdlc-development/corporate-resources.html`, without the list of people who grant access             |
| Reference pages                      | `docs/pages/sdlc-development/roles.html`, `glossary.html`, `reading.html`; built from `scripts/help-reference/` |
| Analyst standard, workspace skill    | `standards/sdlc-analysis-standard/`, `skills/setup-analysis-workspace/`                                         |
| Learning kits of the practice steps  | `stages/` (once separate repositories, with history)                                                            |
| Build and checks                     | `scripts/`                                                                                                      |
| Films                                | sources in `video/`, published files in the `media-v1` release                                                  |

Old course page addresses are kept: `guides/stage-N-ai.html` redirects to `guides/stage-N.html`.

## What stays out

- Password-protected pages of the team site (team atlas, support map, logs and the like) and the encryption of the
  maps.
- The environment development rationale, corporate skills, exports from working systems and the decryption key.
- Browser checks of password-protected pages of the team site.
- Passwords, tokens, keys and personal data of employees.

## What the published material does not show

- `corporate-resources.html` names no employees who grant access to working systems.
- GitLab screenshots with author names, accounts and project ids are replaced with stubs of the same size:
  `assets/gitlab-mr-before-merge*`, `assets/gitlab-mr-branches-r3*`.
- The open edition removed internal numbers and names: the tracker project, the learning epic, the GitLab group,
  the corporate LLM provider and model, the software-request codes. Screenshots of tracker forms, the OpenCode
  model picker, the GitLab request to `intent.md` and the Fork button are not published — the steps are told in
  text; the screenshots of the request approval and of the Kilo answers have their edge strip cropped, the BPMN
  diagram its bottom row "Workstation".
- In place of the model answer in OpenCode Web the provider form is shown (`opencode-web-provider-form.png`), the
  expected answer is given in text; the local session address and gateway data are not published.
- The PDF `astra-ai-trajectory-short.pdf` is not in the repository: its origin and QR are unidentified, and no
  link points to it.
- Links to the old site address were replaced with relative ones.
- The metadata of screenshots and DOCX files (`exiftool -r -G1 -a -s -ext png -ext webp -ext svg -ext docx -ext pdf docs
 standards skills`) carries no authors, paths, GPS or accounts: only color profiles and the comment "Screenshot".

## Learning examples

- Invented characters, project names and task numbers are allowed in examples.
- Use public links for learning repositories. Replace addresses of internal systems and gateways with
  placeholders; [PLATFORMS.md](../standards/sdlc-analysis-standard/PLATFORMS.md) explains where to get the address
  for setting up the workspace.

## Third-party material

Screenshots show the interfaces of GitLab, Jira, VS Code, OpenCode and Kilo; installed dependencies (`marked`,
`motion`, `yaml`) carry their own licenses in `package-lock.json`. The course ships under the MIT license
([LICENSE](../LICENSE)).

- GSAP 3.14 (the npm package `gsap`, from which film preparation lays `assets/gsap.min.js` into the films):
  third-party GreenSock code under its own license (https://gsap.com/standard-license), MIT does not cover it.
  GSAP is not part of the course site. The license text is in
  [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
- The Inter and JetBrains Mono fonts (SIL OFL 1.1) and the Lucide icons (ISC) in the film sources `video/`: their
  license files sit beside them.
- Voice-over: ElevenLabs, a paid plan (Starter), commercial license; checked on 12.10.2026, no limits on a public
  course.

## How the boundary is checked

- `npm test` builds the site, compares its composition with the route list, and checks local links and the absence
  of closed-page markers, old addresses and logins.
- `scripts/gates/published/public-names.ts` checks every tracked file for task numbers, the old repository name
  and local paths; exceptions are listed next to the check.
- `npm run check:full` builds the site, runs `scripts/gates/published/check-published-site.ts` (outbound requests
  and the text of the published files) and `gitleaks dir` over the artifact. `scripts/gates/corp-guard/corp-guard.ts`
  in the local hooks compares changes with the private stop list; the internal-name fingerprints are read from a
  file outside Git.
- Before every push (`lefthook`) `gitleaks git` runs over the whole history and `scripts/gates/key-scan.ts` over every
  file of the outgoing commit.

Decisions with reasons and consequences: `docs/decisions/`.
