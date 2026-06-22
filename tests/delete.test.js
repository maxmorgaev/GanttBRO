/* ============================================================
   U10 — контекстное меню: удаление и возврат в бэклог (AE5).
   Проверяем чистую логику: удаление убирает инициативу (и с
   таймлайна, и из бэклога) + чистит висячие зависимости; возврат
   снимает start/end и статус, инициатива остаётся. Иммутабельность.
   ============================================================ */

import { test } from "node:test";
import assert from "node:assert/strict";

import { removeInitiative, unscheduleInitiative } from "../app/js/contextmenu.js";

function sample() {
  return [
    { id: "a", title: "Сцена A", status: "В работе", start: "2026-08-01", end: "2026-08-14", dependencies: [] },
    { id: "b", title: "Сцена B", status: "Планируется", start: "2026-09-01", end: "2026-09-20", dependencies: ["a"] },
    { id: "c", title: "Идея C", status: "Требует сроков", start: null, end: null, dependencies: ["a", "b"] },
  ];
}

test("removeInitiative: удаление с таймлайна убирает инициативу из состояния", () => {
  const next = removeInitiative(sample(), "a");
  assert.deepEqual(next.map((i) => i.id), ["b", "c"]);
  assert.equal(next.find((i) => i.id === "a"), undefined);
});

test("removeInitiative: удаление из бэклога (без дат) убирает инициативу", () => {
  const next = removeInitiative(sample(), "c");
  assert.deepEqual(next.map((i) => i.id), ["a", "b"]);
});

test("removeInitiative: чистит висячие ссылки-зависимости на удалённую", () => {
  const next = removeInitiative(sample(), "a");
  assert.deepEqual(next.find((i) => i.id === "b").dependencies, []);
  assert.deepEqual(next.find((i) => i.id === "c").dependencies, ["b"]);
});

test("removeInitiative: несуществующий id — состав без изменений", () => {
  const next = removeInitiative(sample(), "zzz");
  assert.deepEqual(next.map((i) => i.id), ["a", "b", "c"]);
});

test("removeInitiative: иммутабельность (исходный массив и объекты не мутируются)", () => {
  const src = sample();
  const snapshot = JSON.stringify(src);
  removeInitiative(src, "a");
  assert.equal(JSON.stringify(src), snapshot);
});

test("unscheduleInitiative: возврат снимает start/end и ставит «Требует сроков», инициатива остаётся", () => {
  const next = unscheduleInitiative(sample(), "a");
  const a = next.find((i) => i.id === "a");
  assert.ok(a, "инициатива остаётся в плане");
  assert.equal(a.start, null);
  assert.equal(a.end, null);
  assert.equal(a.status, "Требует сроков");
  // остальные не тронуты
  assert.equal(next.find((i) => i.id === "b").start, "2026-09-01");
});

test("unscheduleInitiative: иммутабельность исходного элемента", () => {
  const src = sample();
  unscheduleInitiative(src, "a");
  assert.equal(src.find((i) => i.id === "a").start, "2026-08-01");
  assert.equal(src.find((i) => i.id === "a").status, "В работе");
});
