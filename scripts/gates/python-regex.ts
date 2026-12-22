import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface PythonRegexRule {
  readonly label: string;
  readonly pattern: string;
  readonly flags: string;
}

export interface RegexMatch {
  readonly labels: string[];
  readonly redacted: string;
}

const ADAPTER = String.raw`
import json, re, sys

request = json.loads(sys.stdin.buffer.read())

def write_response(value):
    output = json.dumps(value, ensure_ascii=True).encode("utf-8") + b"\n"
    sys.stdout.buffer.write(output)

rules = []
for index, rule in enumerate(request["rules"]):
    flags = 0
    if "i" in rule["flags"]: flags |= re.IGNORECASE
    if "m" in rule["flags"]: flags |= re.MULTILINE
    if "s" in rule["flags"]: flags |= re.DOTALL
    try:
        rules.append((rule["label"], re.compile(rule["pattern"], flags)))
    except Exception:
        write_response({"invalidRule": index})
        sys.exit(2)

results = []
redact_indexes = set(request["redactIndexes"])
for index, text in enumerate(request["texts"]):
    labels = [label for label, pattern in rules if pattern.search(text)]
    redacted = text if index in redact_indexes else ""
    if index in redact_indexes:
        for _, pattern in rules:
            redacted = pattern.sub("[redacted]", redacted)
    results.append({"labels": labels, "redacted": redacted})
write_response({"results": results})
`;

interface AdapterResponse {
  readonly invalidRule?: number;
  readonly results?: RegexMatch[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseResponse(value: unknown): AdapterResponse {
  if (!isRecord(value))
    throw new Error('corp-guard: Python 3 regex adapter returned invalid output');
  if (typeof value.invalidRule === 'number') return { invalidRule: value.invalidRule };
  if (!Array.isArray(value.results))
    throw new Error('corp-guard: Python 3 regex adapter returned invalid output');
  const results: RegexMatch[] = [];
  for (const result of value.results) {
    if (!isRecord(result) || typeof result.redacted !== 'string' || !Array.isArray(result.labels)) {
      throw new Error('corp-guard: Python 3 regex adapter returned invalid output');
    }
    const labels = result.labels;
    if (!labels.every((label): label is string => typeof label === 'string')) {
      throw new Error('corp-guard: Python 3 regex adapter returned invalid output');
    }
    results.push({ labels, redacted: result.redacted });
  }
  return { results };
}

// A batch takes well under a second; a stuck adapter must fail the check instead of hanging a push.
const ADAPTER_TIMEOUT_MS = 120_000;

/**
 * Python reads the request from a private file. Through a pipe, the end of a request over 200 KB
 * sometimes never reached Python, and the check waited for its whole time limit.
 */
function spawnAdapter(request: string) {
  const folder = mkdtempSync(join(tmpdir(), 'corp-guard-'));
  try {
    const path = join(folder, 'request.json');
    writeFileSync(path, request, { mode: 0o600 });
    const input = openSync(path, 'r');
    try {
      return spawnSync('python3', ['-I', '-c', ADAPTER], {
        stdio: [input, 'pipe', 'pipe'],
        encoding: 'utf8',
        maxBuffer: 512 * 1024 * 1024,
        timeout: ADAPTER_TIMEOUT_MS,
      });
    } finally {
      closeSync(input);
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function runAdapter(
  rules: readonly PythonRegexRule[],
  texts: readonly string[],
  redactIndexes: readonly number[],
): AdapterResponse {
  const result = spawnAdapter(JSON.stringify({ rules, texts, redactIndexes }));
  if (result.error) {
    throw new Error(`corp-guard: Python 3 regex adapter failed: ${result.error.message}`);
  }
  const exitReason = result.signal
    ? `terminated by signal ${result.signal}`
    : `exited with status ${result.status ?? 'unknown'}`;
  let response: unknown;
  try {
    response = JSON.parse(result.stdout);
  } catch {
    if (result.signal || result.status !== 0) {
      throw new Error(`corp-guard: Python 3 regex adapter ${exitReason}; see CONTRIBUTING.md`);
    }
    throw new Error('corp-guard: Python 3 regex adapter returned invalid output');
  }
  const parsed = parseResponse(response);
  if (result.signal || (result.status !== 0 && typeof parsed.invalidRule !== 'number')) {
    throw new Error(`corp-guard: Python 3 regex adapter ${exitReason}; see CONTRIBUTING.md`);
  }
  return parsed;
}

export function validatePythonRegexes(rules: readonly PythonRegexRule[]): number | undefined {
  try {
    const response = runAdapter(rules, [], []);
    if (typeof response.invalidRule === 'number') return response.invalidRule;
    if (response.results?.length !== 0)
      throw new Error('corp-guard: Python 3 regex adapter returned invalid output');
    return undefined;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('corp-guard:')) throw error;
    throw new Error('corp-guard: Python 3 regex adapter failed', { cause: error });
  }
}

export function matchPythonRegexes(
  rules: readonly PythonRegexRule[],
  texts: readonly string[],
  redactIndexes: readonly number[],
): RegexMatch[] {
  const response = runAdapter(rules, texts, redactIndexes);
  if (typeof response.invalidRule === 'number')
    throw new Error('corp-guard: stop-list regex became invalid after validation');
  if (!Array.isArray(response.results) || response.results.length !== texts.length) {
    throw new Error('corp-guard: Python 3 regex adapter returned invalid output');
  }
  return response.results;
}
