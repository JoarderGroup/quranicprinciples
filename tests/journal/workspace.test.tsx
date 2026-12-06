import assert from "node:assert/strict";
import test from "node:test";

import { lineDiff } from "@/lib/workspace/diff";
import { isLocalUrl, workspaceEnabled } from "@/lib/workspace/gate";

// QP-0202 §8: the workspace is local-only and off by default.

test("workspace: off by default, never on Vercel, only against a local database", () => {
  const local = { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" };
  assert.equal(workspaceEnabled({}), false);
  assert.equal(workspaceEnabled(local), false);
  assert.equal(workspaceEnabled({ ...local, QP_WORKSPACE: "on" }), true);
  assert.equal(workspaceEnabled({ ...local, QP_WORKSPACE: "on", VERCEL_ENV: "production" }), false);
  assert.equal(workspaceEnabled({ ...local, QP_WORKSPACE: "on", VERCEL_ENV: "preview", VERCEL: "1" }), false);
  assert.equal(workspaceEnabled({ QP_WORKSPACE: "on", NEXT_PUBLIC_SUPABASE_URL: "https://glxrdxvolumjfjrmldgm.supabase.co" }), false);
  assert.equal(isLocalUrl("http://localhost:54321"), true);
  assert.equal(isLocalUrl("http://127.0.0.1.evil.example"), false);
  assert.equal(isLocalUrl("not a url"), false);
});

test("workspace diff: marks removed and added lines, keeps the rest", () => {
  const d = lineDiff("a\nb\nc", "a\nc\nd");
  assert.deepEqual(d, [
    { op: "same", text: "a" },
    { op: "del", text: "b" },
    { op: "same", text: "c" },
    { op: "add", text: "d" },
  ]);
});
