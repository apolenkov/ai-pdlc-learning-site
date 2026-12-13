#!/usr/bin/env node
// Одинаковые файлы роликов лежат в Git один раз; остальные места раскладывает подготовка.
//   node video/_shared/film-copies.mjs          раскладывает копии
//   node video/_shared/film-copies.mjs --check  только сверяет имеющиеся (код 1 при расхождении)
// film-copies.json: источник → места (пути от video/). film-copies-voice.json: ролик →
// { место: источник } — имена *.alignment.json внутри film/assets/vo этого ролика.
// Изменённую копию (новая озвучка, правка набора скетчей) подготовка не затирает: она пишет только
// туда, где пусто или лежит её же прошлая копия. Чтобы оставить свой вариант, уберите строку из
// манифеста и из .gitignore и добавьте файл в Git.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
/** Корни для тестов: fixture подменяет их временным каталогом. */
export const ROOT = { shared: here, video: resolve(here, "..") };

const manifest = (root, name) => {
  const file = resolve(root.shared, name);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
};
const voicePath = (film, name) => `${film}/film/assets/vo/${name}.alignment.json`;

/** Полный список копий: источник → место в ролике. */
export const filmCopies = (root = ROOT) => {
  const out = [];
  const add = (source, path) =>
    out.push({
      source: resolve(root.video, source),
      target: resolve(root.video, path),
      path,
      film: path.split("/")[0],
    });
  for (const [source, targets] of Object.entries(manifest(root, "film-copies.json")))
    for (const target of targets) add(source, target);
  for (const [film, names] of Object.entries(manifest(root, "film-copies-voice.json")))
    for (const [target, source] of Object.entries(names))
      add(voicePath(film, source), voicePath(film, target));
  return out;
};

const digest = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

/** Копии, которые есть на диске и отличаются от источника. */
export const copyDrift = (root = ROOT) =>
  filmCopies(root)
    .filter(({ source, target }) => existsSync(target) && digest(target) !== digest(source))
    .map(({ path }) => path);

/** Учёт того, что разложила подготовка: по нему она отличает свою копию от изменённой автором. */
const ledgerPath = (root) => resolve(root.video, ".film-copies.json");
const readLedger = (root) => {
  try {
    return JSON.parse(readFileSync(ledgerPath(root), "utf8"));
  } catch {
    return {}; // нет или повреждён учёт: изменённые копии остаются на месте
  }
};

export const prepareCopies = (root = ROOT) => {
  const ledger = readLedger(root);
  const all = filmCopies(root);
  const kept = [];
  let written = 0;
  for (const { source, target, path } of all) {
    const want = digest(source);
    const have = existsSync(target) ? digest(target) : undefined;
    if (have !== want) {
      if (have !== undefined && have !== ledger[path]) {
        kept.push(path);
        continue;
      }
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(source, target);
      written++;
    }
    ledger[path] = want;
  }
  const tmp = `${ledgerPath(root)}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(ledger, null, 2)}\n`);
  renameSync(tmp, ledgerPath(root));
  return { written, kept, total: all.length };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    const found = copyDrift();
    for (const path of found) console.error(`${path} отличается от своего источника`);
    console.log(found.length ? "копии роликов расходятся с источниками" : `копии роликов совпадают (${filmCopies().length})`);
    process.exit(found.length ? 1 : 0);
  }
  const { written, kept, total } = prepareCopies();
  for (const path of kept) console.warn(`оставлен свой вариант: ${path} отличается от источника`);
  console.log(`разложено копий роликов: ${written} из ${total}`);
}
