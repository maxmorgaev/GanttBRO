/* ============================================================
   U11 — модель команд и назначение (R17, R19).
   Проверяем чистую логику: добавление (уникальный цвет/стартовые
   имена), переименование, переупорядочивание (включая края),
   удаление (инициативы → «Не назначено»), назначение/снятие.
   Иммутабельность исходных массивов.
   ============================================================ */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  TEAM_COLORS,
  STARTER_TEAM_NAMES,
  nextTeamColor,
  nextTeamName,
  addTeam,
  renameTeam,
  setTeamColor,
  moveTeam,
  removeTeam,
  assignTeam,
  cycleColor,
} from "../app/js/teams.js";

test("addTeam: стартовые имена Лубянка/Патрики, уникальные цвета палитры", () => {
  let teams = addTeam([], { id: "t1" });
  assert.equal(teams[0].name, "Лубянка");
  assert.equal(teams[0].color, TEAM_COLORS[0]);
  assert.equal(teams[0].order, 0);

  teams = addTeam(teams, { id: "t2" });
  assert.equal(teams[1].name, "Патрики");
  assert.equal(teams[1].color, TEAM_COLORS[1]);
  assert.notEqual(teams[0].color, teams[1].color);

  teams = addTeam(teams, { id: "t3" });
  assert.equal(teams[2].name, "Команда 3");
  assert.equal(teams[2].order, 2);
});

test("addTeam: уникальный id и явные имя/цвет уважаются", () => {
  const teams = addTeam([{ id: "t1", name: "Лубянка", color: TEAM_COLORS[0], order: 0 }], {
    id: "t2",
    name: "  Арбат  ",
    color: "#a78bfa",
  });
  assert.equal(teams[1].id, "t2");
  assert.equal(teams[1].name, "Арбат"); // обрезано
  assert.equal(teams[1].color, "#a78bfa");
});

test("nextTeamColor / nextTeamName: без коллизий и по позиции", () => {
  assert.equal(nextTeamColor([]), TEAM_COLORS[0]);
  const two = [
    { id: "a", color: TEAM_COLORS[0], order: 0 },
    { id: "b", color: TEAM_COLORS[1], order: 1 },
  ];
  assert.equal(nextTeamColor(two), TEAM_COLORS[2]);
  assert.equal(nextTeamName([]), STARTER_TEAM_NAMES[0]);
  assert.equal(nextTeamName(two), "Команда 3");
});

test("renameTeam: меняет имя; пустое имя игнорируется", () => {
  const teams = [{ id: "t1", name: "Лубянка", color: TEAM_COLORS[0], order: 0 }];
  assert.equal(renameTeam(teams, "t1", "Центр")[0].name, "Центр");
  assert.equal(renameTeam(teams, "t1", "   ")[0].name, "Лубянка");
});

test("setTeamColor / cycleColor", () => {
  const teams = [{ id: "t1", name: "X", color: TEAM_COLORS[0], order: 0 }];
  assert.equal(setTeamColor(teams, "t1", "#fbbf24")[0].color, "#fbbf24");
  assert.equal(cycleColor(TEAM_COLORS[0]), TEAM_COLORS[1]);
  assert.equal(cycleColor(TEAM_COLORS[TEAM_COLORS.length - 1]), TEAM_COLORS[0]);
});

test("moveTeam: переупорядочивание и no-op на краях", () => {
  const teams = [
    { id: "a", name: "A", color: TEAM_COLORS[0], order: 0 },
    { id: "b", name: "B", color: TEAM_COLORS[1], order: 1 },
    { id: "c", name: "C", color: TEAM_COLORS[2], order: 2 },
  ];
  const down = moveTeam(teams, "a", 1);
  assert.deepEqual(down.map((t) => t.id), ["b", "a", "c"]);
  assert.deepEqual(down.map((t) => t.order), [0, 1, 2]);

  const up = moveTeam(teams, "c", -1);
  assert.deepEqual(up.map((t) => t.id), ["a", "c", "b"]);

  // края — без изменений
  assert.deepEqual(moveTeam(teams, "a", -1).map((t) => t.id), ["a", "b", "c"]);
  assert.deepEqual(moveTeam(teams, "c", 1).map((t) => t.id), ["a", "b", "c"]);
});

test("removeTeam: убирает команду и снимает её с инициатив (→ Не назначено)", () => {
  const teams = [
    { id: "a", name: "A", color: TEAM_COLORS[0], order: 0 },
    { id: "b", name: "B", color: TEAM_COLORS[1], order: 1 },
  ];
  const initiatives = [
    { id: "i1", title: "X", team: "a" },
    { id: "i2", title: "Y", team: "b" },
    { id: "i3", title: "Z", team: null },
  ];
  const { teams: nt, initiatives: ni } = removeTeam(teams, initiatives, "a");
  assert.deepEqual(nt.map((t) => t.id), ["b"]);
  assert.equal(nt[0].order, 0); // переиндексация
  assert.equal(ni.find((i) => i.id === "i1").team, null); // снято
  assert.equal(ni.find((i) => i.id === "i2").team, "b"); // не тронуто
});

test("assignTeam: назначение и снятие команды", () => {
  const initiatives = [{ id: "i1", title: "X", team: null }];
  assert.equal(assignTeam(initiatives, "i1", "a")[0].team, "a");
  const assigned = [{ id: "i1", title: "X", team: "a" }];
  assert.equal(assignTeam(assigned, "i1", null)[0].team, null);
  assert.equal(assignTeam(assigned, "i1", "")[0].team, null);
});

test("иммутабельность: addTeam/moveTeam/removeTeam не мутируют исходники", () => {
  const teams = [{ id: "a", name: "A", color: TEAM_COLORS[0], order: 0 }];
  const snap = JSON.stringify(teams);
  addTeam(teams, { id: "b" });
  moveTeam(teams, "a", 1);
  removeTeam(teams, [], "a");
  assert.equal(JSON.stringify(teams), snap);
});
