import { test } from "node:test";
import assert from "node:assert/strict";

import {
  RANGE_START,
  RANGE_END,
  TOTAL_DAYS,
  ZOOM_LEVELS,
  dayIndex,
  dateToX,
  xToDate,
  isInRange,
  todayISO,
  todayX,
  months,
  quarters,
  weekTicks,
} from "../app/js/timeline.js";

test("диапазон и TOTAL_DAYS", () => {
  assert.equal(RANGE_START, "2026-01-01");
  assert.equal(RANGE_END, "2029-12-31");
  // 2026(365)+2027(365)+2028(366 високосный)+2029(365) = 1461
  assert.equal(TOTAL_DAYS, 1461);
  assert.equal(dayIndex("2026-01-01"), 0);
  assert.equal(dayIndex("2029-12-31"), 1460);
});

test("день↔x обратимо на всём диапазоне для каждого зума", () => {
  const samples = [
    "2026-01-01", "2026-06-23", "2027-03-15", "2028-02-29",
    "2028-12-31", "2029-07-01", "2029-12-31",
  ];
  const labelWidth = 164;
  for (const dayWidth of ZOOM_LEVELS) {
    for (const iso of samples) {
      const x = dateToX(iso, dayWidth, labelWidth);
      assert.equal(xToDate(x, dayWidth, labelWidth), iso, `${iso} @ ${dayWidth}px`);
    }
  }
});

test("xToDate клампит координаты за пределами диапазона", () => {
  const dayWidth = 5.6;
  assert.equal(xToDate(-9999, dayWidth, 164), RANGE_START);
  assert.equal(xToDate(1e9, dayWidth, 164), RANGE_END);
});

test("месяцы: 48 штук, февраль 2028 = 29 дней", () => {
  const ms = months();
  assert.equal(ms.length, 48);
  const feb28 = ms.find((m) => m.year === 2028 && m.month === 1);
  assert.equal(feb28.days, 29);
  const feb27 = ms.find((m) => m.year === 2027 && m.month === 1);
  assert.equal(feb27.days, 28);
  // граница марта 2028 = индекс дня 2028-03-01
  const mar28 = ms.find((m) => m.year === 2028 && m.month === 2);
  assert.equal(mar28.startIndex, dayIndex("2028-03-01"));
});

test("кварталы: 16 штук; Q1 2028 = 91 день (с 29 февраля)", () => {
  const qs = quarters();
  assert.equal(qs.length, 16);
  const q1_2028 = qs.find((q) => q.year === 2028 && q.q === 1);
  assert.equal(q1_2028.days, 91); // 31 + 29 + 31
  assert.equal(q1_2028.label, "Q1 2028");
  const q3_2029 = qs.find((q) => q.year === 2029 && q.q === 3);
  assert.equal(q3_2029.startIndex, dayIndex("2029-07-01"));
});

test("недельные засечки: только понедельники, шаг 7 через границы годов", () => {
  const ticks = weekTicks();
  // все засечки — понедельники
  for (const tick of ticks) {
    const [y, m, d] = tick.iso.split("-").map(Number);
    assert.equal(new Date(Date.UTC(y, m - 1, d)).getUTCDay(), 1);
  }
  // соседние засечки отстоят ровно на 7 дней, в т.ч. на стыке 2027/2028
  for (let i = 1; i < ticks.length; i += 1) {
    assert.equal(ticks[i].index - ticks[i - 1].index, 7);
  }
  const lastOf2027 = ticks.filter((t) => t.iso.startsWith("2027")).at(-1);
  const firstOf2028 = ticks.find((t) => t.iso.startsWith("2028"));
  assert.equal(firstOf2028.index - lastOf2027.index, 7);
});

test("сегодня: реальная дата и позиция; вне диапазона → null", () => {
  // фиксированная дата внутри диапазона
  const inside = new Date("2026-06-23T12:00:00");
  assert.equal(todayISO(inside), "2026-06-23");
  assert.ok(isInRange("2026-06-23"));
  assert.equal(todayX(5.6, 164, inside), dateToX("2026-06-23", 5.6, 164));

  // вне диапазона
  assert.equal(isInRange("2025-12-31"), false);
  assert.equal(isInRange("2030-01-01"), false);
  assert.equal(todayX(5.6, 164, new Date("2030-05-01T00:00:00")), null);
});
