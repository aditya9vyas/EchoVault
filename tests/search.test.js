import test from "node:test";
import assert from "node:assert/strict";
import { rank } from "../src/search.js";
const now = new Date(2026, 3, 2, 12);
const items = [
  { title: "Redis", body: "cache", type: "PDF", time: +now, vector: [1, 0] },
  {
    title: "Scaling",
    body: "redis",
    type: "Note",
    time: +new Date(2026, 3, 1),
    vector: [0, 1],
  },
];
test("title outweighs body", () =>
  assert.deepEqual(rank(items.toReversed(), "redis"), items));
test("calendar and source filters", () =>
  assert.deepEqual(
    rank(items, "that note I saw yesterday", null, now),
    items.slice(1),
  ));
test("semantic recall without literal match", () =>
  assert.deepEqual(rank(items, "database", [1, 0]), items.slice(0, 1)));
