import assert from "node:assert/strict";
import test from "node:test";

import { knowledgeDbEnabled, libraryWords, principleFromLibrary } from "@/lib/knowledge/db";
import { principles } from "@/lib/knowledge/principles";
import { vocabulary } from "@/lib/knowledge/vocabulary";

// QP-0202 §7: the database read layer is off by default and fails safe.

test("knowledge db: off unless the flag and a public key are both set", () => {
  assert.equal(knowledgeDbEnabled({}), false);
  assert.equal(knowledgeDbEnabled({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", NEXT_PUBLIC_SUPABASE_ANON_KEY: "k" }), false);
  assert.equal(knowledgeDbEnabled({ QP_KNOWLEDGE_DB: "on", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" }), false);
  assert.equal(knowledgeDbEnabled({ QP_KNOWLEDGE_DB: "yes", NEXT_PUBLIC_SUPABASE_URL: "u", NEXT_PUBLIC_SUPABASE_ANON_KEY: "k" }), false);
  assert.equal(knowledgeDbEnabled({ QP_KNOWLEDGE_DB: "on", NEXT_PUBLIC_SUPABASE_URL: "u", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "k" }), true);
});

test("knowledge db: flag off returns the local records untouched", async () => {
  const saved = process.env.QP_KNOWLEDGE_DB;
  delete process.env.QP_KNOWLEDGE_DB;
  try {
    const words = await libraryWords(vocabulary);
    assert.equal(words.source, "local");
    assert.equal(words.value, vocabulary);
    const p = await principleFromLibrary(principles[0].slug, principles[0]);
    assert.equal(p.source, "local");
    assert.equal(p.value.record, principles[0]);
    assert.deepEqual(p.value.reviewedConcepts, []);
  } finally {
    if (saved !== undefined) process.env.QP_KNOWLEDGE_DB = saved;
  }
});

test("knowledge db: an unreachable database falls back to local records and says so", async () => {
  const saved = { ...process.env };
  Object.assign(process.env, {
    QP_KNOWLEDGE_DB: "on",
    // Port 9 (discard) refuses or times out; either way the read fails.
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:9",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "not-a-key",
  });
  const warn = console.warn;
  console.warn = () => {};
  try {
    const words = await libraryWords(vocabulary);
    assert.equal(words.source, "local-fallback");
    assert.equal(words.value, vocabulary);
    assert.ok(words.error);
    const p = await principleFromLibrary(principles[0].slug, principles[0]);
    assert.equal(p.source, "local-fallback");
    assert.equal(p.value.record, principles[0]);
  } finally {
    console.warn = warn;
    for (const k of ["QP_KNOWLEDGE_DB", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"]) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});
