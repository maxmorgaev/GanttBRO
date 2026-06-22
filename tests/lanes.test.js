/* ============================================================
   U12 — дорожки и упаковка под-строк (R19, R20).
   Проверяем чистую логику: пересечение интервалов, жадная упаковка в
   минимум под-строк, построение дорожек по командам + «Не назначено».
   ============================================================ */

import { test } from "node:test";
import assert from "node:assert/strict";

import { overlaps, packLane, buildLanes, UNASSIGNED_NAME } from "../app/js/lanes.js";

const iv = (id, start, end, team = null) => ({ id, title: id, start, end, team });

test("overlaps: пересечение по датам включительно", () => {
  assert.equal(overlaps(iv("a", "2026-08-01", "2026-08-10"), iv("b", "2026-08-05", "2026-08-15")), true);
  assert.equal(overlaps(iv("a", "2026-08-01", "2026-08-10"), iv("b", "2026-08-10", "2026-08-20")), true); // касание
  assert.equal(overlaps(iv("a", "2026-08-01", "2026-08-10"), iv("b", "2026-08-11", "2026-08-20")), false);
});

test("packLane: непересекающиеся → одна под-строка", () => {
  const rows = packLane([
    iv("a", "2026-08-01", "2026-08-05"),
    iv("b", "2026-08-10", "2026-08-15"),
    iv("c", "2026-08-20", "2026-08-25"),
  ]);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].map((i) => i.id), ["a", "b", "c"]);
});

test("packLane: пересекающиеся → разные под-строки", () => {
  const rows = packLane([
    iv("a", "2026-08-01", "2026-08-20"),
    iv("b", "2026-08-05", "2026-08-25"),
  ]);
  assert.equal(rows.length, 2);
});

test("packLane: минимум строк = максимум одновременных пересечений", () => {
  // a,b,c все перекрываются в один момент → 3 строки
  const triple = packLane([
    iv("a", "2026-08-01", "2026-08-30"),
    iv("b", "2026-08-05", "2026-08-30"),
    iv("c", "2026-08-10", "2026-08-30"),
  ]);
  assert.equal(triple.length, 3);

  // a长, затем две короткие НЕ пересекаются между собой → 2 строки
  const packed = packLane([
    iv("a", "2026-08-01", "2026-08-30"), // длинный
    iv("b", "2026-08-02", "2026-08-10"),
    iv("c", "2026-08-12", "2026-08-20"), // не пересекается с b
  ]);
  assert.equal(packed.length, 2);
  // b и c уехали в одну под-строку (вторую)
  const second = packed[1].map((i) => i.id);
  assert.deepEqual(second, ["b", "c"]);
});

test("packLane: сортировка по началу независимо от входного порядка", () => {
  const rows = packLane([
    iv("late", "2026-09-01", "2026-09-10"),
    iv("early", "2026-08-01", "2026-08-10"),
  ]);
  assert.deepEqual(rows[0].map((i) => i.id), ["early", "late"]);
});

test("buildLanes: дорожки по командам (order) + «Не назначено» в конце", () => {
  const teams = [
    { id: "t-pat", name: "Патрики", color: "#fb7185", order: 1 },
    { id: "t-lub", name: "Лубянка", color: "#2dd4bf", order: 0 },
  ];
  const initiatives = [
    iv("a", "2026-08-01", "2026-08-10", "t-lub"),
    iv("b", "2026-08-01", "2026-08-10", "t-pat"),
    iv("c", "2026-08-01", "2026-08-10", null), // без команды
    iv("d", null, null, "t-lub"), // бэклог — не попадает на дорожку
  ];
  const lanes = buildLanes(initiatives, teams);
  assert.deepEqual(lanes.map((l) => l.name), ["Лубянка", "Патрики", UNASSIGNED_NAME]);
  assert.equal(lanes[0].id, "t-lub");
  assert.equal(lanes[2].id, null);
  // d (бэклог) нигде нет
  assert.equal(lanes[0].rows.flat().map((i) => i.id).join(""), "a");
  assert.equal(lanes[2].rows.flat().map((i) => i.id).join(""), "c");
});

test("buildLanes: пустые дорожки команд сохраняются (свободный ресурс, AE1)", () => {
  const teams = [{ id: "t-lub", name: "Лубянка", color: "#2dd4bf", order: 0 }];
  const initiatives = [iv("a", "2026-08-01", "2026-08-10", null)];
  const lanes = buildLanes(initiatives, teams);
  assert.equal(lanes[0].name, "Лубянка");
  assert.equal(lanes[0].rows.length, 0); // пустая дорожка команды
  assert.equal(lanes[1].rows.flat().length, 1); // всё в «Не назначено»
});

test("buildLanes: инициатива с несуществующей командой → «Не назначено»", () => {
  const teams = [{ id: "t-lub", name: "Лубянка", color: "#2dd4bf", order: 0 }];
  const lanes = buildLanes([iv("a", "2026-08-01", "2026-08-10", "ghost")], teams);
  assert.equal(lanes[1].rows.flat().map((i) => i.id).join(""), "a");
});
