import { test } from "node:test";
import assert from "node:assert/strict";

import {
  state,
  hydrate,
  toPlan,
  subscribe,
  teamById,
  selected,
  selectedQuarter,
} from "../app/js/state.js";

const samplePlan = {
  updatedAt: "2026-06-22T10:00:00Z",
  initiatives: [
    {
      id: "a",
      title: "Альфа",
      status: "В работе",
      start: "2026-08-01",
      end: "2026-08-20",
      team: "t1",
      priority: "P1",
      conflictGroup: "c1",
      dependencies: [],
      history: [],
    },
    { id: "b", title: "Бета", direction: "Медиа" }, // direction должен отвалиться
  ],
  teams: [{ id: "t1", name: "Лубянка", color: "#2dd4bf", order: 0 }],
};

test("hydrate загружает нормализованные инициативы и команды", () => {
  hydrate(samplePlan, { isDemo: false });
  assert.equal(state.initiatives.length, 2);
  assert.equal(state.teams.length, 1);
  assert.equal(state.isDemo, false);
  assert.equal(state.updatedAt, "2026-06-22T10:00:00Z");
  assert.equal("direction" in state.initiatives[1], false);
});

test("hydrate с пустым ответом → пустое состояние", () => {
  hydrate({ initiatives: null }, { isDemo: true });
  assert.deepEqual(state.initiatives, []);
  assert.deepEqual(state.teams, []);
  assert.equal(state.isDemo, true);
});

test("round-trip save/load сохраняет все поля включая teams", () => {
  hydrate(samplePlan);
  const payload = toPlan();
  assert.ok(Array.isArray(payload.initiatives));
  assert.ok(Array.isArray(payload.teams));

  const before = { initiatives: state.initiatives, teams: state.teams };
  hydrate({ initiatives: payload.initiatives, teams: payload.teams });
  assert.deepEqual(state.initiatives, before.initiatives);
  assert.deepEqual(state.teams, before.teams);
  // ключевые поля инициативы переживают round-trip
  const a = state.initiatives.find((i) => i.id === "a");
  assert.equal(a.team, "t1");
  assert.equal(a.priority, "P1");
  assert.equal(a.conflictGroup, "c1");
  assert.equal(a.status, "В работе");
});

test("selectedId сбрасывается, если инициатива отсутствует", () => {
  hydrate(samplePlan);
  state.selectedId = "a";
  hydrate(samplePlan); // a по-прежнему есть → сохраняется
  assert.equal(state.selectedId, "a");
  hydrate({ initiatives: [{ id: "z", title: "Зет" }] }); // a исчезла
  assert.equal(state.selectedId, null);
});

test("subscribe вызывается при hydrate; отписка работает", () => {
  let calls = 0;
  const unsubscribe = subscribe(() => {
    calls += 1;
  });
  hydrate(samplePlan);
  assert.equal(calls, 1);
  unsubscribe();
  hydrate(samplePlan);
  assert.equal(calls, 1);
});

test("teamById / selected / selectedQuarter", () => {
  hydrate(samplePlan);
  assert.equal(teamById("t1").name, "Лубянка");
  assert.equal(teamById("missing"), null);

  state.selectedId = "a";
  assert.equal(selected().id, "a");
  assert.equal(selectedQuarter(), "Q3 2026"); // start 2026-08-01

  state.selectedId = "b"; // без дат
  assert.equal(selectedQuarter(), null);
});
