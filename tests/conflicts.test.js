/* ============================================================
   U13 — конфликт-группы (R22, R23, R24, R25).
   Проверяем чистую логику: членство (пара = группа из двух), множество
   подсветки (только активные группы ≥2), партнёры, добавление/удаление,
   распад группы при <2 участниках. Иммутабельность.
   ============================================================ */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  conflictMemberIds,
  conflictGroups,
  conflictPartners,
  addConflict,
  removeConflict,
  dissolveUndersized,
} from "../app/js/conflicts.js";

const it_ = (id, group = null) => ({ id, title: id, conflictGroup: group });
let counter = 0;
const makeId = () => `cg-${++counter}`;

test("addConflict: пара инициатив = группа из двух (общий conflictGroup)", () => {
  counter = 0;
  const items = [it_("a"), it_("b"), it_("c")];
  const next = addConflict(items, "a", "b", makeId);
  const ga = next.find((i) => i.id === "a").conflictGroup;
  const gb = next.find((i) => i.id === "b").conflictGroup;
  assert.ok(ga);
  assert.equal(ga, gb);
  assert.equal(next.find((i) => i.id === "c").conflictGroup, null);
});

test("addConflict: третий присоединяется к существующей группе выбранной", () => {
  counter = 0;
  let items = [it_("a"), it_("b"), it_("c")];
  items = addConflict(items, "a", "b", makeId);
  const g = items.find((i) => i.id === "a").conflictGroup;
  items = addConflict(items, "a", "c", makeId);
  assert.equal(items.find((i) => i.id === "c").conflictGroup, g); // та же группа
});

test("conflictMemberIds: только участники активных групп (≥2)", () => {
  // a,b в группе g1 (активна); c в группе-одиночке g2 (не активна)
  const items = [it_("a", "g1"), it_("b", "g1"), it_("c", "g2"), it_("d")];
  const ids = conflictMemberIds(items);
  assert.deepEqual([...ids].sort(), ["a", "b"]);
  assert.equal(ids.has("c"), false); // одиночка не подсвечивается
});

test("conflictGroups / conflictPartners", () => {
  const items = [it_("a", "g1"), it_("b", "g1"), it_("c", "g1"), it_("d")];
  const groups = conflictGroups(items);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].memberIds.sort(), ["a", "b", "c"]);
  assert.deepEqual(conflictPartners(items, "a").map((i) => i.id).sort(), ["b", "c"]);
  assert.deepEqual(conflictPartners(items, "d"), []);
});

test("removeConflict: из пары — группа распадается (оба → null)", () => {
  const items = [it_("a", "g1"), it_("b", "g1"), it_("c")];
  const next = removeConflict(items, "a");
  assert.equal(next.find((i) => i.id === "a").conflictGroup, null);
  assert.equal(next.find((i) => i.id === "b").conflictGroup, null); // остаток <2 → распад
});

test("removeConflict: из тройки — остаётся активная пара", () => {
  const items = [it_("a", "g1"), it_("b", "g1"), it_("c", "g1")];
  const next = removeConflict(items, "a");
  assert.equal(next.find((i) => i.id === "a").conflictGroup, null);
  assert.equal(next.find((i) => i.id === "b").conflictGroup, "g1");
  assert.equal(next.find((i) => i.id === "c").conflictGroup, "g1");
  assert.deepEqual([...conflictMemberIds(next)].sort(), ["b", "c"]);
});

test("dissolveUndersized: одиночная группа схлопывается в null", () => {
  const items = [it_("a", "lonely"), it_("b", "g1"), it_("c", "g1")];
  const next = dissolveUndersized(items);
  assert.equal(next.find((i) => i.id === "a").conflictGroup, null);
  assert.equal(next.find((i) => i.id === "b").conflictGroup, "g1"); // активная — не трогаем
});

test("иммутабельность: addConflict/removeConflict не мутируют исходник", () => {
  const items = [it_("a"), it_("b")];
  const snap = JSON.stringify(items);
  addConflict(items, "a", "b", makeId);
  removeConflict([it_("a", "g1"), it_("b", "g1")], "a");
  assert.equal(JSON.stringify(items), snap);
});
