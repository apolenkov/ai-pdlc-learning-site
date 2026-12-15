import assert from "node:assert/strict";
import { test } from "node:test";

import { keepsAllTasksPending } from "../../scripts/course/planning-tree.js";
import { isGitSha, isSha256 } from "../../scripts/hashes.js";

test("a Git SHA is exactly 40 lowercase hexadecimal digits, a SHA-256 exactly 64", () => {
  assert.ok(isGitSha("0123456789abcdef0123456789abcdef01234567"));
  [
    "",
    "0123456789abcdef0123456789abcdef0123456",
    "0123456789ABCDEF0123456789ABCDEF01234567",
    "0123456789abcdef0123456789abcdef0123456g",
    " 0123456789abcdef0123456789abcdef01234567",
  ].forEach((wrong) => {
    assert.equal(isGitSha(wrong), false, wrong);
  });
  assert.ok(isSha256("a".repeat(64)));
  assert.equal(isSha256("a".repeat(63)), false);
  assert.equal(isSha256("A".repeat(64)), false);
});

test("an imported Change keeps its implementation tasks pending", () => {
  assert.ok(keepsAllTasksPending("- [ ] 1.1 Write the code\n- [ ] 1.2 Test it\n"));
  assert.equal(keepsAllTasksPending("- [x] 1.1 Write the code\n- [ ] 1.2 Test it\n"), false);
  assert.equal(keepsAllTasksPending("- [X] 1.1 Write the code\n"), false);
  assert.equal(keepsAllTasksPending("No tasks here\n"), false);
});
