/* ============================================================
   U9 — инспектор и диалог добавления (чистая логика).
   Проверяем: подпись квартала из start, опции/значение команды,
   запись истории, валидацию и сборку новой инициативы (без direction).
   ============================================================ */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  quarterCaption,
  teamOptions,
  teamValue,
  historyStamp,
  pushHistory,
  validateNewInitiative,
  buildInitiative,
} from "../app/js/inspector.js";

test("quarterCaption: выводится из start и зависит от смены дат", () => {
  assert.equal(quarterCaption("2026-08-15"), "Q3 2026");
  assert.equal(quarterCaption("2026-02-01"), "Q1 2026");
  assert.equal(quarterCaption("2029-12-31"), "Q4 2029");
  // смена даты начала меняет подпись
  assert.equal(quarterCaption("2027-04-10"), "Q2 2027");
  // без даты (бэклог) — «Бэклог», не падает
  assert.equal(quarterCaption(null), "Бэклог");
  assert.equal(quarterCaption(""), "Бэклог");
});

test("teamOptions: ведущая «без команды» + команды по order, отмечена выбранная", () => {
  const teams = [
    { id: "t-b", name: "Патрики", color: "#fb7185", order: 1 },
    { id: "t-a", name: "Лубянка", color: "#2dd4bf", order: 0 },
  ];
  const opts = teamOptions(teams, "t-b");
  assert.deepEqual(
    opts.map((o) => o.label),
    ["— Без команды —", "Лубянка", "Патрики"]
  );
  assert.equal(opts[0].value, "");
  assert.equal(opts[0].selected, false); // выбрана команда → пустая опция не выбрана
  assert.equal(opts.find((o) => o.value === "t-b").selected, true);
  assert.equal(opts.find((o) => o.value === "t-a").selected, false);
});

test("teamOptions: без выбора отмечена пустая опция; пустой список — только она", () => {
  const opts = teamOptions([], null);
  assert.equal(opts.length, 1);
  assert.equal(opts[0].selected, true);
});

test("teamValue: пустая строка снимает команду, иначе id", () => {
  assert.equal(teamValue(""), null);
  assert.equal(teamValue(null), null);
  assert.equal(teamValue("t-a"), "t-a");
});

test("historyStamp: формат дд.мм чч:мм (локальное время)", () => {
  const d = new Date(2026, 7, 5, 9, 3); // 5 авг 09:03 локально
  assert.equal(historyStamp(d), "05.08 09:03");
});

test("pushHistory: правка пишет запись в начало, без дубля подряд, с лимитом", () => {
  let h = pushHistory([], "Изменено название", "05.08 09:03");
  assert.deepEqual(h, ["Изменено название · 05.08 09:03"]);

  // новая запись — в начало
  h = pushHistory(h, "Изменён статус", "05.08 09:04");
  assert.equal(h[0], "Изменён статус · 05.08 09:04");
  assert.equal(h.length, 2);

  // дубль подряд (та же запись) не добавляется
  const same = pushHistory(h, "Изменён статус", "05.08 09:04");
  assert.equal(same.length, 2);

  // ограничение длины (max=3)
  let capped = ["a", "b", "c"];
  capped = pushHistory(capped, "новое", "05.08 09:05", 3);
  assert.deepEqual(capped, ["новое · 05.08 09:05", "a", "b"]);

  // исходный массив не мутируется
  const src = ["x"];
  pushHistory(src, "y", "00.00 00:00");
  assert.deepEqual(src, ["x"]);
});

test("validateNewInitiative: название обязательно, даты обе-или-ни-одной, порядок", () => {
  assert.equal(validateNewInitiative({ title: "" }).ok, false);
  assert.equal(validateNewInitiative({ title: "   " }).ok, false);
  // только одна дата — ошибка
  assert.equal(validateNewInitiative({ title: "X", start: "2026-08-01", end: "" }).ok, false);
  assert.equal(validateNewInitiative({ title: "X", start: "", end: "2026-08-01" }).ok, false);
  // окончание раньше начала
  assert.equal(
    validateNewInitiative({ title: "X", start: "2026-08-10", end: "2026-08-01" }).ok,
    false
  );
  // валидно с датами и без
  assert.equal(validateNewInitiative({ title: "X" }).ok, true);
  assert.equal(
    validateNewInitiative({ title: "X", start: "2026-08-01", end: "2026-08-14" }).ok,
    true
  );
});

test("buildInitiative: запланированная инициатива (пара дат) → Планируется, поля v2", () => {
  const item = buildInitiative(
    { title: "  Главная  ", team: "t-a", start: "2026-08-01", end: "2026-08-14", comment: "  опис  " },
    { id: "initiative-1", stamp: "01.08 12:00" }
  );
  assert.equal(item.id, "initiative-1");
  assert.equal(item.title, "Главная"); // обрезано
  assert.equal(item.status, "Планируется");
  assert.equal(item.start, "2026-08-01");
  assert.equal(item.end, "2026-08-14");
  assert.equal(item.comment, "опис");
  assert.equal(item.team, "t-a");
  assert.equal(item.priority, null);
  assert.equal(item.conflictGroup, null);
  assert.deepEqual(item.dependencies, []);
  assert.deepEqual(item.history, ["Инициатива добавлена в план · 01.08 12:00"]);
  // нет поля direction (миграция drop)
  assert.equal("direction" in item, false);
});

test("buildInitiative: без дат → Требует сроков, команда снимается пустой строкой", () => {
  const item = buildInitiative(
    { title: "Идея", team: "", start: null, end: null },
    { id: "initiative-2", stamp: "01.08 12:00" }
  );
  assert.equal(item.status, "Требует сроков");
  assert.equal(item.start, null);
  assert.equal(item.end, null);
  assert.equal(item.team, null);
  assert.deepEqual(item.history, ["Инициатива добавлена без сроков · 01.08 12:00"]);
});
