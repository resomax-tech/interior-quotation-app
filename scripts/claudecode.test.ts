import { test } from "node:test";
import assert from "node:assert/strict";
import { extractJson } from "../lib/claudeCodeRead";

test("the JSON answer is found with or without a code fence and extra words", () => {
  assert.deepEqual(extractJson('{"a":1}'), { a: 1 });
  assert.deepEqual(
    extractJson('Here you go:\n```json\n{"a":[1,2]}\n```\nDone.'),
    { a: [1, 2] },
  );
  assert.deepEqual(extractJson('Sure. {"a":{"b":2}} thanks'), { a: { b: 2 } });
  assert.equal(extractJson("no json here"), null);
  assert.equal(extractJson("{broken"), null);
});
