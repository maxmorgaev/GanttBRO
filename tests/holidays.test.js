import { test } from "node:test";
import assert from "node:assert/strict";

import {
  isWeekend,
  isHoliday,
  isWorkingDay,
  isDayOff,
  holidayRuns,
  HOLIDAYS,
} from "../app/js/holidays.js";

test("новогодние 2027-01-01..08 — праздники", () => {
  for (let d = 1; d <= 8; d += 1) {
    const iso = `2027-01-${String(d).padStart(2, "0")}`;
    assert.equal(isHoliday(iso), true, iso);
  }
  assert.equal(isHoliday("2027-01-09"), false); // уже не статутный праздник
});

test("День России 2026-06-12 — праздник; обычный будний — нет", () => {
  assert.equal(isHoliday("2026-06-12"), true);
  assert.equal(isHoliday("2026-06-23"), false); // обычный вторник
  assert.equal(isHoliday("2029-11-04"), true); // во всех годах
});

test("суббота/воскресенье определяются во всех годах", () => {
  assert.equal(isWeekend("2026-06-13"), true); // сб
  assert.equal(isWeekend("2026-06-14"), true); // вс
  assert.equal(isWeekend("2026-06-15"), false); // пн
  assert.equal(isWeekend("2029-01-13"), true); // сб 2029
  assert.equal(isWeekend("2029-01-14"), true); // вс 2029
  assert.equal(isWeekend("2028-02-29"), false); // вт (високосный день)
});

test("перенесённые праздничные дни соответствуют таблице", () => {
  assert.equal(isHoliday("2026-03-09"), true); // ← 8 марта (вс)
  assert.equal(isHoliday("2026-05-11"), true); // ← 9 мая (сб)
  assert.equal(isHoliday("2027-05-10"), true); // ← 9 мая (вс)
  assert.equal(isHoliday("2029-11-05"), true); // ← 4 ноября (вс)
});

test("isWorkingDay / isDayOff отражают и выходные, и праздники", () => {
  assert.equal(isWorkingDay("2026-03-16"), true); // обычный пн
  assert.equal(isDayOff("2026-03-16"), false);

  assert.equal(isDayOff("2026-03-08"), true); // вс (выходной)
  assert.equal(isDayOff("2026-03-09"), true); // перенесённый праздник
  assert.equal(isWorkingDay("2026-03-09"), false);

  assert.equal(isDayOff("2026-06-12"), true); // праздник в будни
});

test("holidayRuns: новогодний блок 2026 — один интервал из 8 дней", () => {
  const runs = holidayRuns("2026-01-01", "2026-12-31");
  const ny = runs.find((r) => r.startIso === "2026-01-01");
  assert.ok(ny);
  assert.equal(ny.days, 8);
  // каждый день интервала — праздник
  assert.equal(isHoliday("2026-01-08"), true);
  // в году несколько отдельных интервалов праздников
  assert.ok(runs.length >= 5);
});

test("HOLIDAYS покрывает 2026–2029 (статутные × 4 года + переносы)", () => {
  // 14 статутных дат × 4 года = 56, плюс 7 переносов = 63
  assert.equal(HOLIDAYS.size, 14 * 4 + 7);
});
