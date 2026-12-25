# Course style rules

The course review rules and the owner's wording (decisions of 17.10) apply to the whole course and to every new
stage. The automatic part lives in `scripts/guides/rules/course-rules.test.ts` and
`scripts/guides/rules/course-format-rules.test.ts` and runs inside `npm test`.

1. **Interface and terminal, line by line.** An interface action ("In GitLab: …", "In VS Code: …") and a terminal
   one ("In the terminal: …") come in pairs: the interface line first, then the command. The command sits on one
   line right after its point, without shared blocks and without the phrase "run the commands one by one". An
   action that lives entirely in the terminal (for example, the `openspec` command) needs no pair; when there is
   no command, the text says so ("no Git command is needed").
2. **Links to a place match the position.** Write "above" and "below" only where the block really sits above or
   below on the page; otherwise use an anchor.
3. **No raw step codes in visible text.** Name steps by their meaning ("the second course step", "getting ready
   for Git"), not by the codes С1…С7 and П1…П4. Codes live only in the route data.
4. **One approval and comments.** A human check is one product-owner approval plus comments from the analyst, the
   tech lead and the architect. Do not use the word "marks" (the Russian edition must not say «отметки»): for a
   check it is "approval", for a learner's run it is "progress", for tasks it is "completion status".
5. **Git lives in the shared preparation.** Git content (`.gitignore`, rollback, conflicts, the cheat sheet,
   README and AGENTS) lives in the preparation steps П2 and П4 and is not repeated in the stage courses; a stage
   course links to it.
6. **The owner's wording is for the whole course.** Write artifact terms and practices in Latin script (Intent,
   Spec, ADR, MR/PR, Tests, Pipeline, DORA, Dark Factory), without transliteration. The team is the "AI PDLC
   Process Development Team" (the Russian edition must say «Команда развития процессов AI PDLC»); neither edition
   may say "Enabling Team" or an "implementation team"; the plan is a "change plan" (the Russian edition must say
   «план изменений»), and neither edition may call it a "roadmap"; the term is "AI PDLC" (not "AI-native PDLC");
   the course has no real products or names (Kendo and the like). An agent is shown as the terminal glyph
   `>_`, not as a robot. Status placeholders ("Draft, will clarify …", "this section is being prepared") and
   service TODOs are not in the course sources. The words "draft" and "clarification" are fine where they
   name a document state ("Status: draft"), model work ("the model drafts") or a learning walk-through of a
   mistake.
7. **Every new stage passes these rules before acceptance.** The automatic check is `npm test`:
   - `scripts/guides/rules/course-rules.test.ts` — rules 3, 4, 6 and "one command per block" (rule 1): words,
     terms, step codes, status placeholders and shared command blocks in the step sources. The check reads the
     pages, content and renderer of the guides, the examples, the data, the captions and the standard. Roles and
     glossary come from the course generator in `scripts/help-reference/`.
   - `scripts/guides/rules/course-format-rules.test.ts` — rules 1, 2: the interface/terminal pairs and their order
     (including the alternate variant), one command per block, "above/below" links and the page side they point to.
   - Each test checks itself with a negative control: an injected violation is caught, an allowed wording is not.
     Exceptions (weak examples where the mistake is shown on purpose) are listed in the test with the reason.
