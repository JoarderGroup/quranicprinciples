import assert from "node:assert/strict";
import test from "node:test";

import { labEnabled } from "../../lib/lab.ts";

test("lab is off on Vercel production unless QP_LAB_PUBLIC=1", () => {
  assert.equal(labEnabled({ VERCEL_ENV: "production" }), false);
  assert.equal(labEnabled({ VERCEL_ENV: "production", QP_LAB_PUBLIC: "true" }), false);
  assert.equal(labEnabled({ VERCEL_ENV: "production", QP_LAB_PUBLIC: "1" }), true);
});

test("lab is on for local, preview and plain next start", () => {
  assert.equal(labEnabled({}), true);
  assert.equal(labEnabled({ VERCEL_ENV: "preview" }), true);
  assert.equal(labEnabled({ VERCEL_ENV: "development" }), true);
});
