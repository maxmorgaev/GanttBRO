/* ============================================================
   U14 — импорт / экспорт / сброс (R26, R27, R28).
   Проверяем на реальном экспорте v1 (docs/inputs/...): миграция без
   потерь, drop `direction`, дефолты, сохранение статусов/дат/истории;
   round-trip export→import (включая 2028 и teams); сброс; ошибки.
   ============================================================ */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { parseImport, buildExport, emptyPlan, exportFilename } from "../app/js/importexport.js";

const fixturePath = fileURLToPath(
  new URL("../docs/inputs/mos-roadmap-q3-q4-2026.json", import.meta.url)
);
const fixtureText = readFileSync(fixturePath, "utf8");

test("импорт реального v1: все инициативы на месте, direction отброшен", () => {
  const raw = JSON.parse(fixtureText);
  const { initiatives, teams } = parseImport(fixtureText);

  assert.equal(initiatives.length, raw.initiatives.length); // ничего не потеряно
  assert.equal(teams.length, 0); // v1 без teams → пустой список

  for (const it of initiatives) {
    assert.equal("direction" in it, false); // R27 — direction отброшен
    assert.equal(it.team, null); // дефолты v2
    assert.equal(it.priority, null);
    assert.equal(it.conflictGroup, null);
    assert.ok(Array.isArray(it.dependencies));
    assert.ok(Array.isArray(it.history));
  }
});

test("импорт: статусы (включая «Завершено») и даты сохранены", () => {
  const raw = JSON.parse(fixtureText);
  const { initiatives } = parseImport(fixtureText);

  // «Завершено» с датами сохраняется как «Завершено» (не переписывается)
  const doneSrc = raw.initiatives.find((i) => i.status === "Завершено");
  const doneOut = initiatives.find((i) => i.id === doneSrc.id);
  assert.equal(doneOut.status, "Завершено");
  assert.equal(doneOut.start, doneSrc.start);
  assert.equal(doneOut.end, doneSrc.end);

  // набор статусов сохранён
  const statuses = new Set(initiatives.map((i) => i.status));
  assert.ok(statuses.has("Завершено"));
  assert.ok(statuses.has("В работе"));
  assert.ok(statuses.has("Планируется"));

  // бэклог (без дат) переносится как бэклог
  const backlogSrc = raw.initiatives.filter((i) => !i.start || !i.end).length;
  const backlogOut = initiatives.filter((i) => !i.start || !i.end).length;
  assert.equal(backlogOut, backlogSrc);
});

test("импорт: история и комментарии сохранены", () => {
  const raw = JSON.parse(fixtureText);
  const { initiatives } = parseImport(fixtureText);
  const withHistory = raw.initiatives.find((i) => (i.history || []).length > 0);
  const out = initiatives.find((i) => i.id === withHistory.id);
  assert.deepEqual(out.history, withHistory.history.slice(0, 20));

  const withComment = raw.initiatives.find((i) => i.comment);
  if (withComment) {
    assert.equal(initiatives.find((i) => i.id === withComment.id).comment, withComment.comment.trim());
  }
});

test("round-trip export→import: дата 2028 переживает (не обнуляется)", () => {
  const plan = {
    initiatives: [
      { id: "a", title: "Будущая", status: "Планируется", start: "2028-02-15", end: "2028-03-10",
        comment: "", dependencies: [], history: [], team: null, priority: null, conflictGroup: null },
    ],
    teams: [],
  };
  const exported = buildExport(plan, { generatedAt: "2026-06-23T00:00:00Z" });
  const reimported = parseImport(JSON.stringify(exported));
  const a = reimported.initiatives.find((i) => i.id === "a");
  assert.equal(a.start, "2028-02-15");
  assert.equal(a.end, "2028-03-10");
});

test("round-trip export→import: teams и назначения стабильны", () => {
  const plan = {
    initiatives: [
      { id: "a", title: "X", status: "Планируется", start: "2026-08-01", end: "2026-08-20",
        comment: "", dependencies: [], history: [], team: "t-lub", priority: "P1", conflictGroup: "cg-1" },
      { id: "b", title: "Y", status: "Планируется", start: "2026-08-05", end: "2026-08-25",
        comment: "", dependencies: ["a"], history: [], team: null, priority: null, conflictGroup: "cg-1" },
    ],
    teams: [{ id: "t-lub", name: "Лубянка", color: "#2dd4bf", order: 0 }],
  };
  const reimported = parseImport(JSON.stringify(buildExport(plan)));
  assert.equal(reimported.teams.length, 1);
  assert.equal(reimported.teams[0].name, "Лубянка");
  const a = reimported.initiatives.find((i) => i.id === "a");
  assert.equal(a.team, "t-lub");
  assert.equal(a.priority, "P1");
  assert.equal(a.conflictGroup, "cg-1");
  assert.deepEqual(reimported.initiatives.find((i) => i.id === "b").dependencies, ["a"]);
});

test("buildExport: версия 2, метка времени и клоны (без мутации источника)", () => {
  const plan = { initiatives: [{ id: "a", title: "X", dependencies: [] }], teams: [] };
  const exp = buildExport(plan, { generatedAt: "2026-06-23T00:00:00Z" });
  assert.equal(exp.version, 2);
  assert.equal(exp.generatedAt, "2026-06-23T00:00:00Z");
  exp.initiatives[0].title = "Изменено";
  assert.equal(plan.initiatives[0].title, "X"); // источник не мутирован
});

test("emptyPlan / exportFilename", () => {
  assert.deepEqual(emptyPlan(), { initiatives: [], teams: [] });
  assert.equal(exportFilename(new Date(2026, 5, 23)), "ganttbro-plan-2026-06-23.json");
});

test("parseImport: ошибки на мусоре", () => {
  assert.throws(() => parseImport("{не json"), /JSON/);
  assert.throws(() => parseImport("[]"), /объект плана/);
  assert.throws(() => parseImport('{"foo":1}'), /initiatives/);
});
