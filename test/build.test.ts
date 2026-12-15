import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";

import { build } from "vite";

import { contentSecurityPolicy } from "../vite.config.ts";

const root = resolve(import.meta.dirname, "..");
const JS_FILE = /\.m?js$/u;

interface BundleOutput {
  fileName: string;
  type: string;
  code?: string;
  source?: string | Uint8Array;
}

function bundleOutputs(result: Awaited<ReturnType<typeof build>>): BundleOutput[] {
  return (Array.isArray(result) ? result : [result]).flatMap((bundle) =>
    "output" in bundle ? bundle.output : [],
  );
}

function assertCspMeta(html: string): void {
  assert.match(contentSecurityPolicy, /(?:^|; )connect-src 'none'(?:;|$)/u);
  const meta = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/u.exec(html);
  assert.ok(meta, "index.html must carry the CSP meta tag");
  // Vite escapes the quotes in attribute values; the browser reads the decoded policy.
  assert.equal(meta[1]?.replaceAll("&#39;", "'"), contentSecurityPolicy);
  // A meta CSP applies only to what follows it, so it must come before any script or stylesheet.
  assert.ok(
    html.indexOf("Content-Security-Policy") < html.search(/<script|<link rel="stylesheet"/u),
  );
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/u, "no inline scripts in the built page");
}

function decodeSource(source: string | Uint8Array | undefined): string {
  if (typeof source === "string") return source;
  return new TextDecoder().decode(source);
}

function outputCode(output: BundleOutput): string | undefined {
  if (!JS_FILE.test(output.fileName)) return undefined;
  return output.type === "chunk" ? (output.code ?? "") : decodeSource(output.source);
}

function assertNoNetworkApis(outputs: BundleOutput[]): void {
  // Every emitted script must stay free of network APIs. Files from public/ are copied only when
  // the build writes to disk, so privacy:scan checks them instead.
  outputs.forEach((output) => {
    const code = outputCode(output);
    if (code === undefined) return;
    assert.doesNotMatch(
      code,
      /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/u,
      output.fileName,
    );
  });
}

test("the built page forbids network requests through its CSP", async () => {
  const result = await build({ root, logLevel: "silent", build: { write: false } });
  const outputs = bundleOutputs(result);
  const page = outputs.find((chunk) => chunk.fileName === "index.html");
  assert.ok(page, "the build must emit index.html");
  assert.equal(page.type, "asset", "the build must emit index.html");
  assertCspMeta(String(page.source));
  assertNoNetworkApis(outputs);
});
