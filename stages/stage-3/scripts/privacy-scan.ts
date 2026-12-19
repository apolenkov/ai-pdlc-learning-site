import { readFileSync } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { listRepositoryFiles } from "./repository-files.ts";

// A pattern search, not data-flow analysis: an early signal next to the CSP in the built page.
// Secrets are not searched here: gitleaks does that in the pre-push hook and in CI.
const sourceExtensions = new Set([".cjs", ".js", ".mjs", ".ts", ".tsx"]);

const forbiddenFiles = [
  // .env and .env.*, except the committed .env.example template (gitleaks reads its contents).
  /(^|\/)\.env(?!\.example$)($|\.)/,
  /(^|\/)\.workspace\//,
  /(^|\/)id_(?:rsa|dsa|ecdsa|ed25519)$/,
  /\.(?:key|pem|p12|pfx)$/,
];

const sourceRules = [
  {
    label: "найден сетевой API",
    pattern: /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/,
  },
  {
    label: "найдено хранилище браузера",
    pattern:
      /\b(?:localStorage|sessionStorage|indexedDB)\b|\bcaches\.|\bdocument\.cookie\b|\bcookieStore\b/,
  },
  {
    // CSP does not stop navigation, so leaving the page with data in the URL is caught here.
    label: "найден переход на другой адрес",
    pattern:
      /\bwindow\.open\s*(?:\?\.\s*)?\(|\blocation\s*(?:\.\s*(?:href|pathname|search|hash|host|hostname|port|protocol)\s*)?(?:\+|\|\||&&|\?\?)?=(?![=>])|\blocation\s*\.\s*(?:assign|replace)\s*(?:\?\.\s*)?\(/,
  },
  {
    label: "найдена загрузка внешнего ресурса",
    pattern: /\bimport\s*\(|\bnew\s+(?:Image|Worker|SharedWorker)\b/,
  },
];

const pageRules = [
  {
    label: "ресурс загружается с внешнего адреса",
    pattern:
      /<(?:script|link|img|iframe|source|video|audio|embed|track|object)\b[^>]*\b(?:src|href|data|srcset)\s*=\s*["']?(?:https?:)?\/\//i,
  },
  { label: "встроенный скрипт", pattern: /<script\b(?![^>]*\bsrc\s*=)[^>]*>/i },
  { label: "форма отправляет данные", pattern: /<form\b[^>]*\baction\s*=/i },
];

const styleRules = [
  {
    label: "стиль загружает внешний ресурс",
    pattern: /url\(\s*["']?(?:https?:)?\/\/|@import\b/i,
  },
];

interface ContentRule {
  label: string;
  pattern: RegExp;
}

function rulesFor(name: string, extension: string): ContentRule[] {
  return [
    /^(?:src|public)\//u.test(name) && sourceExtensions.has(extension) ? sourceRules : [],
    extension === ".html" ? pageRules : [],
    extension === ".css" ? styleRules : [],
  ].flat();
}

function findingsFor(name: string, file: string, rules: ContentRule[]): string[] {
  if (rules.length === 0) return [];
  const content = readFileSync(file, "utf8");
  return rules.flatMap(({ label, pattern }) =>
    pattern.test(content) ? [`${name}: ${label}`] : [],
  );
}

function scanFile(root: string, file: string): string[] {
  const name = relative(root, file).split(sep).join("/");
  const forbidden = forbiddenFiles.some((pattern) => pattern.test(name))
    ? [`запрещённый файл: ${name}`]
    : [];
  const findings = findingsFor(name, file, rulesFor(name, extname(file)));
  return [...forbidden, ...findings];
}

/** Every finding as "path: reason"; an empty list means the tree passed. */
export function findPrivacyIssues(root: string): string[] {
  return listRepositoryFiles(root).flatMap((file) => scanFile(root, file));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errors = findPrivacyIssues(resolve(import.meta.dirname, ".."));
  if (errors.length > 0) {
    throw new Error(`Проверка приватности не пройдена:\n- ${errors.join("\n- ")}`);
  }
  console.log(
    "Проверка приватности пройдена: сетевых API, хранилищ браузера и внешних ресурсов не найдено.",
  );
}
