import { test } from "node:test";
import assert from "node:assert/strict";

import {
  targetIndexFromDelta,
  indicatorSlot,
  reorderScheduled,
  REORDER_THRESHOLD,
} from "../app/js/bars.js";

const ROW_H = 30;

test("целевой индекс из вертикального сдвига / высоту строки", () => {
  // ниже порога — на месте
  assert.equal(targetIndexFromDelta(2, REORDER_THRESHOLD - 1, ROW_H, 5), 2);
  assert.equal(targetIndexFromDelta(2, -(REORDER_THRESHOLD - 1), ROW_H, 5), 2);
  // +35px ≈ +1 строка
  assert.equal(targetIndexFromDelta(2, 35, ROW_H, 5), 3);
  // -35px ≈ -1 строка
  assert.equal(targetIndexFromDelta(2, -35, ROW_H, 5), 1);
});

test("целевой индекс клампится к границам списка", () => {
  assert.equal(targetIndexFromDelta(2, 900, ROW_H, 5), 4); // не больше count-1
  assert.equal(targetIndexFromDelta(2, -900, ROW_H, 5), 0); // не меньше 0
});

test("слот индикатора: вниз → target+1, вверх → target", () => {
  assert.equal(indicatorSlot(2, 4), 5); // тащим вниз
  assert.equal(indicatorSlot(4, 2), 2); // тащим вверх
  assert.equal(indicatorSlot(2, 2), 2);
});

test("reorderScheduled переставляет среди запланированных", () => {
  const items = [
    { id: "a", start: "2026-06-01", end: "2026-06-10" },
    { id: "b", start: "2026-06-05", end: "2026-06-15" },
    { id: "c", start: "2026-07-01", end: "2026-07-10" },
    { id: "d", start: "2026-08-01", end: "2026-08-10" },
  ];
  assert.deepEqual(reorderScheduled(items, "a", 2).map((i) => i.id), ["b", "c", "a", "d"]);
  assert.deepEqual(reorderScheduled(items, "d", 0).map((i) => i.id), ["d", "a", "b", "c"]);
  // исходный массив не мутирован
  assert.deepEqual(items.map((i) => i.id), ["a", "b", "c", "d"]);
});

test("reorderScheduled сохраняет элементы бэклога (без дат) на местах", () => {
  const items = [
    { id: "a", start: "2026-06-01", end: "2026-06-10" },
    { id: "x", start: null, end: null }, // бэклог
    { id: "b", start: "2026-06-05", end: "2026-06-15" },
    { id: "c", start: "2026-07-01", end: "2026-07-10" },
  ];
  // переставить c в начало среди запланированных (a,b,c) → c,a,b; x остаётся
  const out = reorderScheduled(items, "c", 0).map((i) => i.id);
  assert.deepEqual(out, ["c", "a", "x", "b"]);
});

test("reorderScheduled: индекс за пределами видимого → в конец", () => {
  const items = [
    { id: "a", start: "2026-06-01", end: "2026-06-10" },
    { id: "b", start: "2026-06-05", end: "2026-06-15" },
  ];
  assert.deepEqual(reorderScheduled(items, "a", 99).map((i) => i.id), ["b", "a"]);
});
