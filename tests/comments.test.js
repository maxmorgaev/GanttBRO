/* ============================================================
   U15 — серверный тред комментариев (чистая логика model.js).
   Проверяем нормализацию (дефолты/обрезка/отбрасывание) и выборку
   комментариев инициативы (фильтр + новые сверху).
   ============================================================ */

import { test } from "node:test";
import assert from "node:assert/strict";

import { normalizeComments, commentsForInitiative } from "../app/js/model.js";

test("normalizeComments: дефолты id/author, отбрасывает без initiativeId/text", () => {
  const out = normalizeComments([
    { id: "c1", initiativeId: "a", author: "Аня", text: "Привет", createdAt: "2026-06-23T10:00:00+00:00" },
    { initiativeId: "a", text: "Без id и имени", createdAt: "2026-06-23T11:00:00+00:00" },
    { initiativeId: "", text: "нет инициативы" }, // отброшено
    { initiativeId: "b", text: "" }, // пустой текст — отброшено
    "мусор", // не объект — отфильтровано до map
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].author, "Аня");
  assert.equal(out[1].author, "Без имени"); // дефолт
  assert.equal(out[1].id, "comment-2"); // дефолт по индексу (после фильтра объектов)
});

test("normalizeComments: не массив → []", () => {
  assert.deepEqual(normalizeComments(null), []);
  assert.deepEqual(normalizeComments(undefined), []);
  assert.deepEqual(normalizeComments({}), []);
});

test("normalizeComments: обрезка длины author/text", () => {
  const [c] = normalizeComments([
    {
      initiativeId: "a",
      author: "x".repeat(200),
      text: "y".repeat(3000),
      createdAt: "2026-06-23T10:00:00Z",
    },
  ]);
  assert.equal(c.author.length, 80);
  assert.equal(c.text.length, 2000);
});

test("commentsForInitiative: фильтр по инициативе, новые сверху", () => {
  const comments = [
    { id: "1", initiativeId: "a", author: "A", text: "старый", createdAt: "2026-06-23T09:00:00Z" },
    { id: "2", initiativeId: "b", author: "B", text: "другая", createdAt: "2026-06-23T10:00:00Z" },
    { id: "3", initiativeId: "a", author: "C", text: "новый", createdAt: "2026-06-23T12:00:00Z" },
  ];
  const out = commentsForInitiative(comments, "a");
  assert.deepEqual(out.map((c) => c.id), ["3", "1"]);
});

test("commentsForInitiative: пустой/невалидный вход → []", () => {
  assert.deepEqual(commentsForInitiative(null, "a"), []);
  assert.deepEqual(commentsForInitiative([], "a"), []);
  assert.deepEqual(commentsForInitiative(undefined, "a"), []);
});
