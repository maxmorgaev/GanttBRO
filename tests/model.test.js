import { test } from "node:test";
import assert from "node:assert/strict";

import {
  normalizeInitiatives,
  normalizeTeams,
  normalizePlan,
  quarterLabel,
  validDate,
} from "../app/js/model.js";

test("инициатива без новых полей получает дефолты", () => {
  const [item] = normalizeInitiatives([{ id: "a", title: "Альфа" }]);
  assert.equal(item.team, null);
  assert.equal(item.priority, null);
  assert.equal(item.conflictGroup, null);
  assert.deepEqual(item.dependencies, []);
  assert.deepEqual(item.history, []);
});

test("миграция v1: direction отбрасывается", () => {
  const [item] = normalizeInitiatives([
    { id: "a", title: "Альфа", direction: "Медиа" },
  ]);
  assert.equal("direction" in item, false);
});

test("явный статус сохраняется при загрузке", () => {
  const [item] = normalizeInitiatives([
    { id: "a", title: "Альфа", status: "В работе", start: "2026-08-01", end: "2026-08-10" },
  ]);
  assert.equal(item.status, "В работе");
});

test("дефолт статуса из дат только при отсутствии явного", () => {
  const [withDates] = normalizeInitiatives([
    { id: "a", title: "Альфа", start: "2026-08-01", end: "2026-08-10" },
  ]);
  assert.equal(withDates.status, "Планируется");

  const [noDates] = normalizeInitiatives([{ id: "b", title: "Бета" }]);
  assert.equal(noDates.status, "Требует сроков");
});

test("импортированная «Завершено» с датами сохраняет «Завершено»", () => {
  const [item] = normalizeInitiatives(
    [{ id: "a", title: "Альфа", status: "Завершено", start: "2026-03-01", end: "2026-03-20" }],
    { strict: true }
  );
  assert.equal(item.status, "Завершено");
});

test("квартал: дата августа 2026 → Q3 2026; null → без квартала", () => {
  assert.equal(quarterLabel("2026-08-15"), "Q3 2026");
  assert.equal(quarterLabel("2027-01-01"), "Q1 2027");
  assert.equal(quarterLabel("2029-12-31"), "Q4 2029");
  assert.equal(quarterLabel(null), null);
});

test("validDate: реальная дата в горизонте 2026–2029", () => {
  assert.equal(validDate("2028-02-29"), "2028-02-29"); // 2028 високосный
  assert.equal(validDate("2026-02-30"), null); // несуществующая
  assert.equal(validDate("2025-12-31"), null); // до диапазона
  assert.equal(validDate("2030-01-01"), null); // после диапазона
  assert.equal(validDate("нет"), null);
});

test("инвертированные даты обнуляются (lenient) и бросают (strict)", () => {
  const [lenient] = normalizeInitiatives([
    { id: "a", title: "Альфа", start: "2026-09-10", end: "2026-09-01" },
  ]);
  assert.equal(lenient.start, null);
  assert.equal(lenient.end, null);

  assert.throws(() =>
    normalizeInitiatives([{ id: "a", title: "Альфа", start: "2026-09-10", end: "2026-09-01" }], {
      strict: true,
    })
  );
});

test("дата 2028 года проходит нормализацию (контракт экспорт→импорт U14)", () => {
  const [item] = normalizeInitiatives([
    { id: "a", title: "Альфа", start: "2028-05-01", end: "2028-06-01" },
  ]);
  assert.equal(item.start, "2028-05-01");
  assert.equal(item.end, "2028-06-01");
});

test("normalizeTeams: не массив → []", () => {
  assert.deepEqual(normalizeTeams(null), []);
  assert.deepEqual(normalizeTeams("x"), []);
});

test("normalizeTeams: команда без имени отбрасывается, дубли id — тоже", () => {
  const teams = normalizeTeams([
    { id: "t1", name: "Лубянка", color: "#2dd4bf", order: 0 },
    { id: "t2", color: "#fb7185" }, // без имени → drop
    { id: "t1", name: "Дубль", color: "#38bdf8" }, // дубль id → drop
  ]);
  assert.equal(teams.length, 1);
  assert.equal(teams[0].name, "Лубянка");
});

test("normalizeTeams: цвет вне формата → дефолт; порядок 0..n", () => {
  const teams = normalizeTeams([
    { id: "b", name: "Б", color: "не цвет", order: 5 },
    { id: "a", name: "А", color: "#a78bfa", order: 1 },
  ]);
  // отсортированы по order и переиндексированы
  assert.deepEqual(teams.map((t) => t.id), ["a", "b"]);
  assert.deepEqual(teams.map((t) => t.order), [0, 1]);
  assert.equal(teams.find((t) => t.id === "b").color, "#58657e");
  assert.equal(teams.find((t) => t.id === "a").color, "#a78bfa");
});

test("normalizePlan: план без teams → пустой список", () => {
  const plan = normalizePlan({ initiatives: [{ id: "a", title: "А" }] });
  assert.deepEqual(plan.teams, []);
  assert.equal(plan.initiatives.length, 1);

  const empty = normalizePlan({});
  assert.deepEqual(empty.initiatives, []);
  assert.deepEqual(empty.teams, []);
});

test("зависимости переотображаются на финальные id и чистятся", () => {
  const items = normalizeInitiatives([
    { id: "a", title: "А", dependencies: ["b", "a", "ghost"] },
    { id: "b", title: "Б" },
  ]);
  const a = items.find((i) => i.id === "a");
  assert.deepEqual(a.dependencies, ["b"]); // self и несуществующий убраны
});

test("нормализация идемпотентна (round-trip стабилен)", () => {
  const once = normalizeInitiatives([
    {
      id: "a",
      title: "Альфа",
      status: "Завершено",
      start: "2026-08-01",
      end: "2026-08-10",
      team: "t1",
      priority: "P2",
      conflictGroup: "c1",
      dependencies: ["b"],
      history: ["создана"],
    },
    { id: "b", title: "Бета" },
  ]);
  const twice = normalizeInitiatives(once);
  assert.deepEqual(twice, once);
});
