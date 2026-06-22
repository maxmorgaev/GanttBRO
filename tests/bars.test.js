import { test } from "node:test";
import assert from "node:assert/strict";

import {
  MIN_DURATION,
  durationDays,
  moveDates,
  resizeStart,
  resizeEnd,
  pxToDays,
  barGeometry,
} from "../app/js/bars.js";

test("durationDays — включительно", () => {
  assert.equal(durationDays("2026-06-01", "2026-06-10"), 10);
  assert.equal(durationDays("2026-06-01", "2026-06-01"), 1);
});

test("move сдвигает обе даты на дельту, длительность сохраняется", () => {
  const r = moveDates("2026-06-01", "2026-06-10", 5);
  assert.deepEqual(r, { start: "2026-06-06", end: "2026-06-15" });
  assert.equal(durationDays(r.start, r.end), 10);
});

test("move клампит к началу диапазона, длительность сохраняется", () => {
  const r = moveDates("2026-01-05", "2026-01-15", -10);
  assert.equal(r.start, "2026-01-01");
  assert.equal(durationDays(r.start, r.end), durationDays("2026-01-05", "2026-01-15"));
});

test("move клампит к концу диапазона, длительность сохраняется", () => {
  const r = moveDates("2029-12-20", "2029-12-31", 10);
  assert.equal(r.end, "2029-12-31");
  assert.equal(durationDays(r.start, r.end), durationDays("2029-12-20", "2029-12-31"));
});

test("resize-left соблюдает минимум и не инвертирует", () => {
  // тянем левый край далеко вправо → стоп за min до конца
  const start = resizeStart("2026-06-01", "2026-06-10", 20);
  assert.equal(start, "2026-06-04"); // end - (7-1)
  assert.equal(durationDays(start, "2026-06-10"), MIN_DURATION);
});

test("resize-left клампит к началу диапазона", () => {
  const start = resizeStart("2026-06-01", "2026-06-10", -300);
  assert.equal(start, "2026-01-01");
});

test("resize-right соблюдает минимум и не инвертирует", () => {
  const end = resizeEnd("2026-06-10", "2026-06-20", -50);
  assert.equal(end, "2026-06-16"); // start + (7-1)
  assert.equal(durationDays("2026-06-10", end), MIN_DURATION);
});

test("resize-right клампит к концу диапазона", () => {
  const end = resizeEnd("2029-12-01", "2029-12-10", 300);
  assert.equal(end, "2029-12-31");
});

test("pxToDays округляет пиксели в дни по ширине дня", () => {
  assert.equal(pxToDays(28, 5.6), 5);
  assert.equal(pxToDays(-14, 5.6), -2); // -2.5 → -2 (Math.round округляет .5 вверх)
  assert.equal(pxToDays(-17, 5.6), -3); // -3.04 → -3
  assert.equal(pxToDays(0, 5.6), 0);
});

test("barGeometry соответствует датам при разном зуме", () => {
  const item = { start: "2026-01-01", end: "2026-01-10" };
  // 2026-01-01 = индекс 0
  assert.deepEqual(barGeometry(item, 5.6, 164), { left: 164, width: 56 }); // 10 дней × 5.6
  assert.deepEqual(barGeometry(item, 10, 0), { left: 0, width: 100 });

  const later = { start: "2026-01-11", end: "2026-01-20" }; // индекс 10
  assert.equal(barGeometry(later, 5.6, 164).left, 164 + 10 * 5.6);
});
