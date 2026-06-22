import { test } from "node:test";
import assert from "node:assert/strict";

import {
  isBacklog,
  groupByPriority,
  setPriorityAndOrder,
  scheduleFromBacklog,
  DEFAULT_DURATION,
} from "../app/js/backlog.js";

const sample = () => [
  { id: "s1", title: "Запланирована", priority: null, start: "2026-06-01", end: "2026-06-10" },
  { id: "a", title: "Альфа", priority: "P1", start: null, end: null },
  { id: "b", title: "Бета", priority: "P2", start: null, end: null },
  { id: "c", title: "Гамма", priority: null, start: null, end: null },
  { id: "d", title: "Дельта", priority: "P1", start: null, end: null },
];

test("isBacklog: без полной пары дат", () => {
  assert.equal(isBacklog({ start: null, end: null }), true);
  assert.equal(isBacklog({ start: "2026-06-01", end: null }), true);
  assert.equal(isBacklog({ start: "2026-06-01", end: "2026-06-10" }), false);
});

test("группировка по приоритету; null → «Без приоритета»; запланированные исключены", () => {
  const groups = groupByPriority(sample());
  const byKey = Object.fromEntries(groups.map((g) => [g.key ?? "none", g.items.map((i) => i.id)]));
  assert.deepEqual(byKey.P1, ["a", "d"]);
  assert.deepEqual(byKey.P2, ["b"]);
  assert.deepEqual(byKey.P3, []);
  assert.deepEqual(byKey.none, ["c"]); // s1 (с датами) не в бэклоге
  assert.equal(groups.length, 4);
});

test("setPriorityAndOrder меняет приоритет, сохраняя порядок прочих", () => {
  const initial = sample();
  // b: P2 → P1, в конец секции P1
  const out = setPriorityAndOrder(initial, "b", "P1");
  const p1 = groupByPriority(out).find((g) => g.key === "P1").items.map((i) => i.id);
  assert.deepEqual(p1, ["a", "d", "b"]); // a,d сохранили порядок, b добавлен в конец
  // исходный массив не мутирован
  assert.equal(initial.find((i) => i.id === "b").priority, "P2");
});

test("setPriorityAndOrder с beforeId вставляет перед целевой карточкой", () => {
  // c (none) → P1 перед 'd'
  const out = setPriorityAndOrder(sample(), "c", "P1", "d");
  const p1 = groupByPriority(out).find((g) => g.key === "P1").items.map((i) => i.id);
  assert.deepEqual(p1, ["a", "c", "d"]);
});

test("новый/импортированный (priority=null) попадает в «Без приоритета»", () => {
  const out = setPriorityAndOrder(sample(), "a", null); // снять приоритет
  const none = groupByPriority(out).find((g) => g.key === null).items.map((i) => i.id);
  assert.ok(none.includes("a"));
});

test("scheduleFromBacklog задаёт даты и статус", () => {
  const r = scheduleFromBacklog("2026-08-03");
  assert.equal(r.start, "2026-08-03");
  assert.equal(r.end, "2026-08-16"); // +13 дней (DEFAULT_DURATION=14)
  assert.equal(r.status, "Планируется");
  assert.equal(DEFAULT_DURATION, 14);
});

test("scheduleFromBacklog клампит к горизонту", () => {
  const r = scheduleFromBacklog("2029-12-28");
  assert.equal(r.start, "2029-12-28");
  assert.equal(r.end, "2029-12-31"); // конец обрезан к горизонту
});
