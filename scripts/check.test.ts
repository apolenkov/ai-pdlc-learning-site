import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
  baselineStateEdits,
  changed,
  cleanGitEnv,
  contractRows,
  countedPhraseEdits,
  expectUrlOk,
  expectUrlProblem,
  failing,
  failingEdit,
  failingSpec,
  getMock,
  net,
  problemsEdit,
  problemsOf,
  referenceCases,
  referenceProblems,
  repo,
  resetRows,
  rule,
  runLocalRepo,
  site,
  step1Md,
  step2Md,
} from "./check.test/support.ts";
import {
  annuityPayment,
  checkOnline,
  checkUrl,
  contractProblems,
  githubSlug,
  headingSlugs,
  links,
  plainInput,
  resetValues,
  scenarioRows,
  SPEC,
} from "./check.ts";
import { foldersOverLimit } from "./check-folder-files.ts";

await describe("markdown helpers", () => {
  it("builds GitHub anchors from Cyrillic headings with punctuation", () => {
    assert.equal(
      githubSlug("Через терминал · точные команды и восстановление"),
      "через-терминал--точные-команды-и-восстановление",
    );
    assert.equal(
      githubSlug("Шаг 2. Проверяем и согласуем: поздний старт"),
      "шаг-2-проверяем-и-согласуем-поздний-старт",
    );
  });

  it("numbers repeated headings like GitHub", () => {
    assert.deepEqual([...headingSlugs("## A\n## A\n```\n## not a heading\n```")], ["a", "a-1"]);
  });

  it("reads inline, auto and reference links in prose but not in code", () => {
    const md =
      "See [a](a.md) and <https://x.test/p>.\n`[b](b.md)`\n```\n[c](c.md)\n```\n[ref]: d.md";
    assert.deepEqual(links(md), ["a.md", "https://x.test/p", "d.md"]);
  });

  it("does not take a footnote for a link definition", () => {
    assert.deepEqual(links("Text[^1].\n\n[^1]: Пояснение к тексту."), []);
  });
});

await describe("localRepo", () => {
  it("walks the folder outside Git and lists only tracked files in a clone without origin", () => {
    const dir = mkdtempSync(join(tmpdir(), "kit-"));
    const env = cleanGitEnv();
    try {
      writeFileSync(join(dir, "a.md"), "one\r\ntwo");
      mkdirSync(join(dir, "drafts"));
      writeFileSync(join(dir, "drafts", "note.md"), "draft");
      assert.deepEqual(runLocalRepo(`${dir}/`).files.toSorted(), ["a.md", "drafts/note.md"]);
      assert.deepEqual(runLocalRepo(dir).files.toSorted(), ["a.md", "drafts/note.md"]);
      execFileSync("git", ["init", "-q"], { cwd: dir, env });
      execFileSync("git", ["add", "a.md"], { cwd: dir, env });
      const found = runLocalRepo(`${dir}/`);
      assert.deepEqual(found.files, ["a.md"]);
      assert.equal(found.content, "one\ntwo");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

await describe("folder structure", () => {
  it("allows up to 12 .ts files in a folder and rejects 13", () => {
    const dir = mkdtempSync(join(tmpdir(), "folders-"));
    const writeTs = (file: string): void => {
      writeFileSync(join(dir, file), "");
    };
    try {
      Array.from({ length: 12 }, (_, index) => `file-${String(index)}.ts`).forEach(writeTs);
      assert.deepEqual(foldersOverLimit(dir), []);
      writeTs("file-12.ts");
      assert.match(foldersOverLimit(dir).join("\n"), /\.: 13 \.ts files \(maximum 12\)/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

await describe("contract arithmetic", () => {
  it("matches the payments of the baseline", () => {
    assert.equal(annuityPayment(3_000_000, 16, 240), 41_738);
    assert.equal(annuityPayment(120_000, 0, 12), 10_000);
  });

  it("reads only plain three-value inputs", () => {
    assert.deepEqual(plainInput("120 000 ₽; 0%; 1,5 месяца"), [120_000, 0, 1.5]);
    assert.equal(plainInput("Сначала 120 000 ₽; 0%; 12 месяцев, затем 1,5 месяца"), undefined);
    assert.deepEqual(plainInput("-1 000 ₽; −5%; 12 месяцев"), [-1000, -5, 12]);
  });

  it("expects a payment for a valid input and an error for an invalid one", () => {
    // allow-cyrillic: quotes the spelling the check accepts. «платеж» without ё is still a payment, so «a» passes. «b», «c» and «e» break the rules; «d» and «f» are correct.
    assert.deepEqual(contractProblems(contractRows), [
      "«b»: the input is valid, but no payment is expected",
      "«c»: the input is invalid, but no error is expected",
      "«e»: the input is invalid, but no error is expected",
    ]);
  });

  it("takes the reset values from the first baseline scenario", () => {
    assert.deepEqual(resetValues(scenarioRows(repo.read(SPEC))), [
      "3 000 000 ₽",
      "16%",
      "240 месяц",
    ]);
  });
});

await describe("checkContent baseline and payments", () => {
  it("passes on the committed kit", () => {
    assert.deepEqual(failing(repo), []);
  });

  it("rejects a baseline with the step 1 solution in it", () => {
    const solved = changed({
      [SPEC]: (text) =>
        text.replace(
          /(\| Недопустимый срок .*\n)/,
          "$1| Успешный расчёт, затем ошибка | x | y |\n",
        ),
    });
    assert.deepEqual(failing(solved), ["baseline-scenarios"]);
  });

  it("rejects a payment that does not follow the formula or cannot be read", () => {
    assert.deepEqual(failingSpec("41 738 ₽", "41 739 ₽"), ["payments"]);
    assert.deepEqual(failingSpec("41 738 ₽", "41 739 ₽."), ["payments"]);
  });

  it("rejects the step 1 and step 2 rules, an answered question and a filled SHA on main", () => {
    baselineStateEdits.forEach((edit) => {
      assert.deepEqual(failing(changed(edit)), ["baseline-state"]);
    });
  });
});

await describe("checkContent document rules", () => {
  it("rejects learner work committed to the kit", () => {
    assert.deepEqual(failing(changed({}, { "intents/clear-calculation-result.md": "# Замысел" })), [
      "baseline-state",
    ]);
  });

  it("rejects a document that names other reset values", () => {
    const edit = (text: string): string => text.replace(/240\s+месяцев/, "120 месяцев");
    assert.deepEqual(failingEdit("ai/request.md", edit), ["reset-values"]);
  });

  it("rejects a document that weakens the repeated reset", () => {
    const edit = (text: string): string =>
      text.replace("не показывает ошибку", "показывает ошибку");
    assert.deepEqual(failingEdit("AGENTS.md", edit), ["repeat-reset"]);
  });

  it("rejects a lost rule on human approval", () => {
    const edit = (text: string): string =>
      text.replace("ИИ и автоматическая проверка одобрение не заменяют", "");
    assert.deepEqual(failingEdit("AGENTS.md", edit), ["human-approval"]);
  });
});

await describe("checkContent labels and counts", () => {
  it("rejects a document where every copy of a counted phrase has another number", () => {
    assert.deepEqual(
      failingEdit("review/request.md", (text) =>
        text.replaceAll("восемь сценариев", "семь сценариев"),
      ),
      ["scenario-counts"],
    );
    countedPhraseEdits.forEach(([file, from, to]) => {
      const edit = (text: string): string => {
        assert.ok(text.includes(from), `${file} has «${from}»`);
        return text.replace(new RegExp(from, "gi"), to);
      };
      assert.ok(problemsEdit(file, edit, "scenario-counts").length > 0, `${file}: ${to}`);
    });
  });

  it("rejects an old step label in a learner document", () => {
    assert.deepEqual(
      failingEdit("README.md", (text) => `${text}\nПродолжайте на R2.\n`),
      ["old-step-labels"],
    );
    assert.deepEqual(
      failingEdit("README.md", (text) => `${text}\nВерсия R10 и CR1 не метки шагов.\n`),
      [],
    );
  });
});

await describe("checkContent local links", () => {
  it("rejects a broken file link, a broken anchor and a malformed escape", () => {
    const broken = changed({
      "README.md": (text) =>
        text.replace("(transfer.md)", "(transfers.md)").replace("(SECURITY.md)", "(a%zz.md)"),
      "review/request.md": (text) => text.replace("#дальше-по-курсу", "#дальше"),
    });
    const problems = problemsOf(broken, "local-links");
    assert.equal(problems.length, 3);
    assert.ok(problems.some((problem) => problem.includes("transfers.md does not exist")));
    assert.ok(problems.some((problem) => problem.includes("malformed")));
    assert.ok(problems.some((problem) => problem.includes("no heading #дальше")));
  });
});

await describe("checkReference", () => {
  it("accepts references that add one step 1 and three reset scenarios to the baseline", () => {
    assert.deepEqual(referenceProblems(step1Md, step2Md()), []);
  });

  it("finds the reset rule after another sentence that names the button", () => {
    assert.deepEqual(
      referenceProblems(
        step1Md,
        step2Md(resetRows, rule.replace("Действие", "Форма содержит кнопку «Сбросить». Действие")),
      ),
      [],
    );
  });

  it("reads the reset rule from the prose, not from a scenario row", () => {
    assert.match(
      referenceProblems(
        step1Md,
        step2Md(resetRows, "Сброс не запускает расчёт автоматически.\n\n"),
      ).join("\n"),
      /does not name all initial values/,
    );
  });
});

await describe("checkReference rejection", () => {
  it("rejects each broken part of a reference", () => {
    referenceCases.forEach(([s1, s2, expected]) => {
      assert.ok(
        referenceProblems(s1, s2).some((problem) => expected.test(problem)),
        `${String(expected)} not reported`,
      );
    });
  });

  it("rejects a reference whose added step 1 scenario keeps the old result", () => {
    const s1 = step1Md.replace("ошибка у поля срока и «—»", "ошибка у поля срока");
    const s2 = step2Md().replace("ошибка у поля срока и «—»", "ошибка у поля срока");
    assert.ok(
      referenceProblems(s1, s2).some((problem) => problem.includes("must end with an error")),
    );
  });
});

await describe("online pages and GitHub links", () => {
  it("follows the language redirect and finds the fragment", async () => {
    await expectUrlOk("https://course.test/a.html#jira");
    await expectUrlProblem("https://course.test/a.html#kilo", /no element #kilo/);
    await expectUrlProblem("https://course.test/missing.html", /HTTP 404/);
  });

  it("checks GitHub links by branch, raw file, workflow file and repository", async () => {
    await expectUrlOk("https://github.com/o/r/compare/course/example/one...course/example/two");
    await expectUrlProblem(
      "https://github.com/o/r/compare/course/example/one...nope",
      /branches nope do not exist/,
    );
    await expectUrlOk("https://github.com/o/r/blob/main/docs/x.md");
    await expectUrlProblem("https://github.com/o/r/blob/dev/docs/x.md", /HTTP 404/);
    await expectUrlOk("https://github.com/o/r/actions/workflows/check.yml/badge.svg?branch=main");
    await expectUrlProblem(
      "https://github.com/o/r/actions/workflows/missing.yml",
      /no \.github\/workflows\/missing\.yml/,
    );
    await assert.rejects(
      checkUrl("https://github.com/o/missing/security/advisories/new", site, net),
    );
  });
});

await describe("online reference commits", () => {
  it("reads the reference specifications at the listed commits and reports them", async () => {
    const legacy = changed({
      "README.md": () =>
        "[step 2](https://github.com/o/r/compare/course/example/one...course/example/two)",
      "docs/practice.md": () => "",
      "ai/request.md": () => "",
      "review/request.md": () => "",
    });
    const missing = await checkOnline(legacy, net);
    assert.match(missing.report.get("step1-reference")?.[0] ?? "", /practice[.]md.*missing/);
    const kit = changed({ "docs/practice.md": () => legacy.read("README.md") });
    const { report, notes } = await checkOnline(kit, net);
    const expectedRaw = `https://raw.githubusercontent.com/o/r/${"1".repeat(40)}/specification.md`;
    assert.ok(getMock.mock.calls.some((call) => call.arguments[0] === expectedRaw));
    assert.match(notes[0] ?? "", /course\/example\/one@1{40}, course\/example\/two@2{40}/);
    assert.match((report.get("step1-reference") ?? [])[0] ?? "", /HTTP 404 \/ 404/);
  });
});

await describe("online repository identity", () => {
  it("says when it cannot tell which repository it checks", async () => {
    const kit = {
      ...changed({
        "docs/practice.md": () => "",
        "README.md": () => "",
        "ai/request.md": () => "",
        "review/request.md": () => "",
      }),
      slug: "",
    };
    const { report } = await checkOnline(kit, net);
    assert.ok(
      (report.get("external-links") ?? []).some((problem) =>
        problem.includes("repository is unknown"),
      ),
    );
  });
});
